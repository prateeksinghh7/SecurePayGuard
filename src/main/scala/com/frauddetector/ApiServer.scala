package com.frauddetector

import cats.effect.{IO, IOApp}
import io.circe.generic.auto._
import org.http4s.{HttpRoutes, Response, Status}
import org.http4s.circe.CirceEntityCodec.circeEntityDecoder
import org.http4s.circe.CirceEntityEncoder._
import org.http4s.dsl.io._
import org.http4s.ember.server.EmberServerBuilder
import org.mindrot.jbcrypt.BCrypt

import java.net.{URI, URLEncoder}
import java.net.http.{HttpClient, HttpRequest, HttpResponse}
import java.nio.charset.StandardCharsets
import java.nio.file.{Files, Paths}
import java.sql.{Connection, DriverManager}
import java.time.Duration
import java.util.Base64
import scala.collection.JavaConverters._
import scala.collection.mutable.ListBuffer

final case class FraudTransaction(
    transactionId: String,
    customerId: String,
    amount: Double,
    transactionTime: String,
    transactionCity: String,
    fraudReason: String,
    riskLevel: String
)

final case class RegisterRequest(
    fullName: String,
    email: String,
    password: String
)

final case class LoginRequest(
    email: String,
    password: String
)

final case class AuthResponse(
    success: Boolean,
    message: String,
    fullName: Option[String] = None
)

final case class PaymentCheckRequest(
    userEmail: String,
    amount: Double,
    merchant: String,
    city: String,
    deviceKnown: Boolean,
    merchantTrusted: Boolean,
    otpFailures: Int,
    rapidPayments: Boolean
)

final case class AlertStatus(
    sms: String,
    email: String
)

final case class PaymentCheckResponse(
    riskScore: Int,
    riskLevel: String,
    recommendedAction: String,
    message: String,
    reasons: List[String],
    alerts: Option[AlertStatus] = None
)

final case class ApiError(message: String)

final case class MlMetrics(
    model: String,
    accuracy: Double,
    auc: Double,
    trainingRows: Long,
    testRows: Long
)

object ApiServer extends IOApp.Simple {

  private val dbUrl = "jdbc:postgresql://localhost:5432/frauddb"
  private val dbUser = "frauduser"
  private val dbPassword = "fraudpass"

  private val httpClient =
    HttpClient
      .newBuilder()
      .connectTimeout(Duration.ofSeconds(15))
      .build()

  private val envValues: Map[String, String] = loadEnvFile()

  private def loadEnvFile(): Map[String, String] = {
    val path = Paths.get(".env")

    if (!Files.exists(path)) {
      Map.empty
    } else {
      Files
        .readAllLines(path, StandardCharsets.UTF_8)
        .asScala
        .toList
        .flatMap { rawLine =>
          val line = rawLine.trim

          if (line.isEmpty || line.startsWith("#") || !line.contains("=")) {
            None
          } else {
            val pair = line.split("=", 2)
            Some(pair(0).trim -> pair(1).trim)
          }
        }
        .toMap
    }
  }

  private def config(name: String): String =
    sys.env
      .get(name)
      .orElse(envValues.get(name))
      .map(_.trim)
      .getOrElse("")

  private def hasConfig(names: String*): Boolean =
    names.forall(name => config(name).nonEmpty)

  private def basicAuthHeader: String = {
    val credentials =
      s"${config("TWILIO_API_KEY_SID")}:${config("TWILIO_API_KEY_SECRET")}"

    "Basic " + Base64
      .getEncoder
      .encodeToString(credentials.getBytes(StandardCharsets.UTF_8))
  }

  private def formEncode(values: List[(String, String)]): String =
    values
      .map {
        case (key, value) =>
          s"${URLEncoder.encode(key, "UTF-8")}=${URLEncoder.encode(value, "UTF-8")}"
      }
      .mkString("&")

  private def jsonEscape(value: String): String =
    value
      .replace("\\", "\\\\")
      .replace("\"", "\\\"")
      .replace("\n", "\\n")
      .replace("\r", "\\r")

  private def htmlEscape(value: String): String =
    value
      .replace("&", "&amp;")
      .replace("<", "&lt;")
      .replace(">", "&gt;")
      .replace("\"", "&quot;")

  private def loadMlMetrics(): Option[MlMetrics] = {
    val path = Paths.get(
      "models",
      "fraud-random-forest",
      "metrics.properties"
    )

    if (!Files.exists(path)) {
      None
    } else {
      val values = Files
        .readAllLines(path, StandardCharsets.UTF_8)
        .asScala
        .flatMap { line =>
          line.split("=", 2) match {
            case Array(key, value) => Some(key.trim -> value.trim)
            case _                 => None
          }
        }
        .toMap

      for {
        model <- values.get("model")
        accuracy <- values.get("accuracy").flatMap(value => scala.util.Try(value.toDouble).toOption)
        auc <- values.get("auc").flatMap(value => scala.util.Try(value.toDouble).toOption)
        trainingRows <- values.get("trainingRows").flatMap(value => scala.util.Try(value.toLong).toOption)
        testRows <- values.get("testRows").flatMap(value => scala.util.Try(value.toLong).toOption)
      } yield MlMetrics(model, accuracy, auc, trainingRows, testRows)
    }
  }

  private def withConnection[A](work: Connection => A): A = {
    Class.forName("org.postgresql.Driver")

    val connection = DriverManager.getConnection(dbUrl, dbUser, dbPassword)

    try {
      work(connection)
    } finally {
      connection.close()
    }
  }

  private def initialiseDatabase(): Unit =
    withConnection { connection =>
      val statement = connection.createStatement()

      try {
        statement.executeUpdate(
          """
            |CREATE TABLE IF NOT EXISTS app_users (
            |  id SERIAL PRIMARY KEY,
            |  full_name VARCHAR(120) NOT NULL,
            |  email VARCHAR(255) NOT NULL UNIQUE,
            |  password_hash VARCHAR(255) NOT NULL,
            |  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
            |)
            |""".stripMargin
        )

        statement.executeUpdate(
          """
            |CREATE TABLE IF NOT EXISTS payment_checks (
            |  id SERIAL PRIMARY KEY,
            |  user_email VARCHAR(255) NOT NULL,
            |  amount DOUBLE PRECISION NOT NULL,
            |  merchant VARCHAR(255) NOT NULL,
            |  payment_city VARCHAR(120) NOT NULL,
            |  device_known BOOLEAN NOT NULL,
            |  merchant_trusted BOOLEAN NOT NULL,
            |  otp_failures INTEGER NOT NULL,
            |  rapid_payments BOOLEAN NOT NULL,
            |  risk_score INTEGER NOT NULL,
            |  risk_level VARCHAR(32) NOT NULL,
            |  recommended_action VARCHAR(120) NOT NULL,
            |  checked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
            |)
            |""".stripMargin
        )
      } finally {
        statement.close()
      }
    }

  private def emailExists(email: String): Boolean =
    withConnection { connection =>
      val statement = connection.prepareStatement(
        "SELECT 1 FROM app_users WHERE LOWER(email) = ?"
      )

      try {
        statement.setString(1, email.toLowerCase)

        val resultSet = statement.executeQuery()

        try {
          resultSet.next()
        } finally {
          resultSet.close()
        }
      } finally {
        statement.close()
      }
    }

  private def createUser(request: RegisterRequest): Unit =
    withConnection { connection =>
      val statement = connection.prepareStatement(
        """
          |INSERT INTO app_users (full_name, email, password_hash)
          |VALUES (?, ?, ?)
          |""".stripMargin
      )

      try {
        statement.setString(1, request.fullName.trim)
        statement.setString(2, request.email.trim.toLowerCase)
        statement.setString(
          3,
          BCrypt.hashpw(request.password, BCrypt.gensalt())
        )

        statement.executeUpdate()
      } finally {
        statement.close()
      }
    }

  private def findUser(email: String): Option[(String, String)] =
    withConnection { connection =>
      val statement = connection.prepareStatement(
        """
          |SELECT full_name, password_hash
          |FROM app_users
          |WHERE LOWER(email) = ?
          |""".stripMargin
      )

      try {
        statement.setString(1, email.trim.toLowerCase)

        val resultSet = statement.executeQuery()

        try {
          if (resultSet.next()) {
            Some(
              resultSet.getString("full_name") ->
                resultSet.getString("password_hash")
            )
          } else {
            None
          }
        } finally {
          resultSet.close()
        }
      } finally {
        statement.close()
      }
    }

  private def analysePayment(
      payment: PaymentCheckRequest
  ): PaymentCheckResponse = {
    var score = 0
    val reasons = ListBuffer[String]()

    if (!payment.merchantTrusted) {
      score += 30
      reasons += "Unverified merchant or website"
    }

    if (!payment.deviceKnown) {
      score += 20
      reasons += "New device detected"
    }

    if (payment.otpFailures >= 2) {
      score += 25
      reasons += s"${payment.otpFailures} failed OTP attempts"
    }

    if (payment.rapidPayments) {
      score += 20
      reasons += "Rapid repeat payment pattern"
    }

    if (payment.amount >= 100000 && !payment.merchantTrusted) {
      score += 15
      reasons += "High-value payment to an unverified merchant"
    }

    if (payment.amount >= 150000 && !payment.deviceKnown) {
      score += 10
      reasons += "High-value payment from a new device"
    }

    val finalScore = Math.min(score, 99)

    if (finalScore >= 55) {
      PaymentCheckResponse(
        riskScore = finalScore,
        riskLevel = "HIGH RISK",
        recommendedAction = "BLOCK & VERIFY",
        message =
          "This payment has multiple suspicious signals. Bank verification is required.",
        reasons = reasons.toList
      )
    } else if (finalScore >= 25) {
      PaymentCheckResponse(
        riskScore = finalScore,
        riskLevel = "VERIFY",
        recommendedAction = "OTP REQUIRED",
        message =
          "The payment needs an additional identity check before approval.",
        reasons = reasons.toList
      )
    } else {
      PaymentCheckResponse(
        riskScore = finalScore,
        riskLevel = "LOW RISK",
        recommendedAction = "PAYMENT ALLOWED",
        message =
          "The transaction pattern looks genuine. It can be processed safely.",
        reasons =
          if (reasons.isEmpty) {
            List("Known device and trusted merchant pattern")
          } else {
            reasons.toList
          }
      )
    }
  }

  private def sendSmsAlert(
      payment: PaymentCheckRequest,
      result: PaymentCheckResponse
  ): String = {
    val required = Seq(
      "TWILIO_ACCOUNT_SID",
      "TWILIO_API_KEY_SID",
      "TWILIO_API_KEY_SECRET",
      "TWILIO_FROM_NUMBER",
      "ALERT_TO_PHONE"
    )

    if (!hasConfig(required: _*)) {
      "skipped — SMS configuration is incomplete"
    } else {
      try {
        // Twilio trial accounts accept this predefined template identifier,
        // not a custom SMS message body.
        val message = "sms_appointment_reminders"

        val body = formEncode(
          List(
            "To" -> config("ALERT_TO_PHONE"),
            "From" -> config("TWILIO_FROM_NUMBER"),
            "Body" -> message
          )
        )

        val request =
          HttpRequest
            .newBuilder(
              URI.create(
                s"https://api.twilio.com/2010-04-01/Accounts/${config("TWILIO_ACCOUNT_SID")}/Messages.json"
              )
            )
            .header("Authorization", basicAuthHeader)
            .header(
              "Content-Type",
              "application/x-www-form-urlencoded; charset=UTF-8"
            )
            .POST(HttpRequest.BodyPublishers.ofString(body))
            .build()

        val response = httpClient.send(
          request,
          HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8)
        )

        if (response.statusCode() / 100 == 2) {
          "sent"
        } else {
          s"failed — Twilio SMS returned HTTP ${response.statusCode()}: ${response.body()}"
        }
      } catch {
        case error: Exception =>
          s"failed — ${error.getMessage.take(120)}"
      }
    }
  }

  private def sendEmailAlert(
      payment: PaymentCheckRequest,
      result: PaymentCheckResponse
  ): String = {
    val required = Seq(
      "TWILIO_API_KEY_SID",
      "TWILIO_API_KEY_SECRET",
      "ALERT_FROM_EMAIL",
      "ALERT_TO_EMAIL"
    )

    if (!hasConfig(required: _*)) {
      "skipped — email configuration is incomplete"
    } else {
      try {
        val reasonsHtml =
          result.reasons
            .map(reason => s"<li>${htmlEscape(reason)}</li>")
            .mkString

        val subject =
          s"SecurePayGuard Alert: High-risk payment detected"

        val plainText =
          s"""High-risk payment detected.
             |Amount: ₹${payment.amount}
             |Merchant: ${payment.merchant}
             |City: ${payment.city}
             |Risk score: ${result.riskScore}/100
             |Recommended action: ${result.recommendedAction}
             |Reasons: ${result.reasons.mkString(", ")}
             |Do not proceed until verification is complete.""".stripMargin

        val html =
          s"""
             |<html>
             |  <body style="font-family:Arial,sans-serif;color:#172033">
             |    <h2 style="color:#d64545">High-risk payment alert</h2>
             |    <p>SecurePayGuard detected a suspicious payment attempt.</p>
             |    <p><strong>Amount:</strong> ₹${payment.amount}</p>
             |    <p><strong>Merchant:</strong> ${htmlEscape(payment.merchant)}</p>
             |    <p><strong>City:</strong> ${htmlEscape(payment.city)}</p>
             |    <p><strong>Risk score:</strong> ${result.riskScore}/100</p>
             |    <p><strong>Recommended action:</strong> ${result.recommendedAction}</p>
             |    <p><strong>Signals detected:</strong></p>
             |    <ul>$reasonsHtml</ul>
             |    <p>Please do not proceed until the payment is verified.</p>
             |  </body>
             |</html>
             |""".stripMargin

        val payload =
          s"""{
             |  "from": {
             |    "address": "${jsonEscape(config("ALERT_FROM_EMAIL"))}",
             |    "name": "SecurePayGuard"
             |  },
             |  "to": [
             |    {
             |      "address": "${jsonEscape(config("ALERT_TO_EMAIL"))}",
             |      "name": "Security Alert Recipient"
             |    }
             |  ],
             |  "content": {
             |    "subject": "${jsonEscape(subject)}",
             |    "html": "${jsonEscape(html)}",
             |    "text": "${jsonEscape(plainText)}"
             |  }
             |}""".stripMargin

        val request =
          HttpRequest
            .newBuilder(URI.create("https://comms.twilio.com/v1/Emails"))
            .header("Authorization", basicAuthHeader)
            .header("Content-Type", "application/json")
            .POST(
              HttpRequest.BodyPublishers.ofString(
                payload,
                StandardCharsets.UTF_8
              )
            )
            .build()

        val response = httpClient.send(
          request,
          HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8)
        )

        if (response.statusCode() / 100 == 2) {
          "sent"
        } else {
          s"failed — Twilio Email returned HTTP ${response.statusCode()}: ${response.body()}"
        }
      } catch {
        case error: Exception =>
          s"failed — ${error.getMessage.take(120)}"
      }
    }
  }

  private def sendHighRiskAlerts(
      payment: PaymentCheckRequest,
      result: PaymentCheckResponse
  ): AlertStatus = {
    val smsResult = sendSmsAlert(payment, result)
    val emailResult = sendEmailAlert(payment, result)

    println(s"High-risk alerts → SMS: $smsResult | Email: $emailResult")

    AlertStatus(
      sms = smsResult,
      email = emailResult
    )
  }

  private def savePaymentCheck(
      payment: PaymentCheckRequest,
      result: PaymentCheckResponse
  ): Unit =
    withConnection { connection =>
      val statement = connection.prepareStatement(
        """
          |INSERT INTO payment_checks (
          |  user_email,
          |  amount,
          |  merchant,
          |  payment_city,
          |  device_known,
          |  merchant_trusted,
          |  otp_failures,
          |  rapid_payments,
          |  risk_score,
          |  risk_level,
          |  recommended_action
          |)
          |VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          |""".stripMargin
      )

      try {
        statement.setString(1, payment.userEmail.trim.toLowerCase)
        statement.setDouble(2, payment.amount)
        statement.setString(3, payment.merchant.trim)
        statement.setString(4, payment.city.trim)
        statement.setBoolean(5, payment.deviceKnown)
        statement.setBoolean(6, payment.merchantTrusted)
        statement.setInt(7, payment.otpFailures)
        statement.setBoolean(8, payment.rapidPayments)
        statement.setInt(9, result.riskScore)
        statement.setString(10, result.riskLevel)
        statement.setString(11, result.recommendedAction)

        statement.executeUpdate()
      } finally {
        statement.close()
      }
    }

  private def fraudTransactions(): List[FraudTransaction] =
    withConnection { connection =>
      val statement = connection.createStatement()

      try {
        val resultSet = statement.executeQuery(
          """
            |SELECT
            |  transaction_id,
            |  customer_id,
            |  amount,
            |  transaction_time,
            |  transaction_city,
            |  fraud_reason,
            |  risk_level
            |FROM fraud_transactions
            |ORDER BY transaction_id
            |""".stripMargin
        )

        val transactions = ListBuffer[FraudTransaction]()

        try {
          while (resultSet.next()) {
            transactions += FraudTransaction(
              transactionId = resultSet.getString("transaction_id"),
              customerId = resultSet.getString("customer_id"),
              amount = resultSet.getDouble("amount"),
              transactionTime = resultSet
                .getTimestamp("transaction_time")
                .toLocalDateTime
                .toString
                .replace("T", " "),
              transactionCity = resultSet.getString("transaction_city"),
              fraudReason = resultSet.getString("fraud_reason"),
              riskLevel = resultSet.getString("risk_level")
            )
          }

          transactions.toList
        } finally {
          resultSet.close()
        }
      } finally {
        statement.close()
      }
    }

  private val routes = HttpRoutes.of[IO] {
    case GET -> Root / "health" =>
      Ok(Map("status" -> "Bank Fraud Detector API is running"))

    case GET -> Root / "ml" / "metrics" =>
      IO.blocking(loadMlMetrics()).flatMap {
        case Some(metrics) => Ok(metrics)
        case None => NotFound(ApiError("Train the ML model before viewing metrics."))
      }

    case GET -> Root / "fraud-transactions" =>
      IO.blocking(fraudTransactions()).flatMap(Ok(_))

    case request @ POST -> Root / "auth" / "register" =>
      request.as[RegisterRequest].flatMap { user =>
        val email = user.email.trim.toLowerCase
        val name = user.fullName.trim

        if (name.isEmpty || email.isEmpty || user.password.length < 6) {
          BadRequest(
            AuthResponse(
              success = false,
              message =
                "Enter a name, valid email, and password of at least 6 characters."
            )
          )
        } else {
          IO.blocking(emailExists(email)).flatMap {
            case true =>
              Conflict(
                AuthResponse(
                  success = false,
                  message = "An account already exists with this email."
                )
              )

            case false =>
              IO.blocking(createUser(user)).flatMap { _ =>
                Ok(
                  AuthResponse(
                    success = true,
                    message = "Account created successfully.",
                    fullName = Some(name)
                  )
                )
              }
          }
        }
      }

    case request @ POST -> Root / "auth" / "login" =>
      request.as[LoginRequest].flatMap { login =>
        IO.blocking(findUser(login.email)).flatMap {
          case Some((name, passwordHash))
              if BCrypt.checkpw(login.password, passwordHash) =>
            Ok(
              AuthResponse(
                success = true,
                message = "Login successful.",
                fullName = Some(name)
              )
            )

          case _ =>
            IO.pure(
              Response[IO](status = Status.Unauthorized).withEntity(
                AuthResponse(
                  success = false,
                  message = "Incorrect email or password."
                )
              )
            )
        }
      }

    case request @ POST -> Root / "payment" / "check" =>
      request.as[PaymentCheckRequest].flatMap { payment =>
        if (
          payment.userEmail.trim.isEmpty ||
          payment.amount <= 0 ||
          payment.merchant.trim.isEmpty ||
          payment.city.trim.isEmpty ||
          payment.otpFailures < 0
        ) {
          BadRequest(
            ApiError("Enter valid payment details before checking risk.")
          )
        } else {
          val result = analysePayment(payment)

          IO.blocking {
            savePaymentCheck(payment, result)

            if (result.riskLevel == "HIGH RISK") {
              result.copy(
                alerts = Some(sendHighRiskAlerts(payment, result))
              )
            } else {
              result
            }
          }.flatMap(Ok(_))
        }
      }
  }

  override def run: IO[Unit] =
    IO.blocking(initialiseDatabase()) *>
      IO.println("API server is running at http://localhost:8080") *>
      EmberServerBuilder
        .default[IO]
        .withHttpApp(routes.orNotFound)
        .build
        .useForever
}
