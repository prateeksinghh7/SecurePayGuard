package com.frauddetector

import java.util.Properties
import java.nio.charset.StandardCharsets
import java.nio.file.{Files, Paths}

import org.apache.spark.ml.Pipeline
import org.apache.spark.ml.classification.RandomForestClassifier
import org.apache.spark.ml.evaluation.{BinaryClassificationEvaluator, MulticlassClassificationEvaluator}
import org.apache.spark.ml.feature.{OneHotEncoder, StringIndexer, VectorAssembler}
import org.apache.spark.ml.functions.vector_to_array
import org.apache.spark.sql.SparkSession
import org.apache.spark.sql.functions._

object FraudDetector {
  def main(args: Array[String]): Unit = {
    val spark = SparkSession.builder()
      .appName("Bank Fraud Detector")
      .master("local[*]")
      .getOrCreate()

    spark.sparkContext.setLogLevel("WARN")

    val customers = spark.read
      .option("header", "true")
      .option("inferSchema", "true")
      .csv("data/customers.csv")

    val transactions = spark.read
      .option("header", "true")
      .option("inferSchema", "true")
      .csv("data/transactions.csv")

    val trainingData = transactions
      .join(customers, Seq("customer_id"))
      .withColumn("transaction_time", to_timestamp(col("transaction_time")))
      .withColumn("amount", col("amount").cast("double"))
      .withColumn("hour_of_day", hour(col("transaction_time")).cast("double"))
      .withColumn(
        "city_mismatch",
        when(col("transaction_city") =!= col("home_city"), 1.0).otherwise(0.0)
      )
      .withColumn("label", col("is_fraud").cast("double"))

    val merchantIndexer = new StringIndexer()
      .setInputCol("merchant")
      .setOutputCol("merchant_index")
      .setHandleInvalid("keep")

    val cityIndexer = new StringIndexer()
      .setInputCol("transaction_city")
      .setOutputCol("city_index")
      .setHandleInvalid("keep")

    val encoder = new OneHotEncoder()
      .setInputCols(Array("merchant_index", "city_index"))
      .setOutputCols(Array("merchant_vector", "city_vector"))

    val assembler = new VectorAssembler()
      .setInputCols(
        Array(
          "amount",
          "hour_of_day",
          "city_mismatch",
          "merchant_vector",
          "city_vector"
        )
      )
      .setOutputCol("features")

    val classifier = new RandomForestClassifier()
      .setLabelCol("label")
      .setFeaturesCol("features")
      .setPredictionCol("prediction")
      .setProbabilityCol("probability")
      .setNumTrees(100)
      .setMaxDepth(6)
      .setSeed(42L)

    val pipeline = new Pipeline()
      .setStages(Array(merchantIndexer, cityIndexer, encoder, assembler, classifier))

    val Array(trainData, testData) = trainingData.randomSplit(Array(0.8, 0.2), 42L)
    val trainingRows = trainData.count()
    val testRows = testData.count()

    val model = pipeline.fit(trainData)
    model.write.overwrite().save("models/fraud-random-forest")

    val testPredictions = model.transform(testData)

    val accuracy = new MulticlassClassificationEvaluator()
      .setLabelCol("label")
      .setPredictionCol("prediction")
      .setMetricName("accuracy")
      .evaluate(testPredictions)

    val auc = new BinaryClassificationEvaluator()
      .setLabelCol("label")
      .setRawPredictionCol("rawPrediction")
      .setMetricName("areaUnderROC")
      .evaluate(testPredictions)

    val metricsFile = Paths.get(
      "models",
      "fraud-random-forest",
      "metrics.properties"
    )

    val metrics =
      f"""model=Random Forest Classifier
         |accuracy=$accuracy%.6f
         |auc=$auc%.6f
         |trainingRows=$trainingRows
         |testRows=$testRows
         |""".stripMargin

    Files.write(metricsFile, metrics.getBytes(StandardCharsets.UTF_8))

    val fraudResults = model
      .transform(trainingData)
      .withColumn(
        "ml_fraud_probability",
        vector_to_array(col("probability")).getItem(1)
      )
      .withColumn(
        "fraud_reason",
        when(
          col("prediction") === 1.0,
          concat(
            lit("ML predicted fraud ("),
            format_number(col("ml_fraud_probability") * 100, 1),
            lit("% confidence)")
          )
        ).otherwise("ML predicted genuine transaction")
      )
      .withColumn(
        "risk_level",
        when(col("prediction") === 1.0, "HIGH").otherwise("LOW")
      )
      .select(
        "transaction_id",
        "customer_id",
        "amount",
        "transaction_time",
        "transaction_city",
        "fraud_reason",
        "risk_level",
        "label",
        "prediction",
        "ml_fraud_probability"
      )

    val dbUrl = "jdbc:postgresql://localhost:5432/frauddb"

    val dbProperties = new Properties()
    dbProperties.setProperty("user", "frauduser")
    dbProperties.setProperty("password", "fraudpass")
    dbProperties.setProperty("driver", "org.postgresql.Driver")

    fraudResults.write
      .mode("overwrite")
      .jdbc(dbUrl, "fraud_transactions", dbProperties)

    println("Random Forest fraud model trained and saved to models/fraud-random-forest")
    println(f"Test accuracy: ${accuracy * 100}%.1f%%")
    println(f"Test AUC: $auc%.3f")
    println("ML fraud results saved to PostgreSQL!")
    fraudResults.show(false)

    spark.stop()
  }
}
