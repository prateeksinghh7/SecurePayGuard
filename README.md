# SecurePayGuard

SecurePayGuard is an AI-powered payment fraud detection and risk alert system. It checks a payment before completion using multiple fraud signals—not only the transaction amount.

## Features

- User registration and login with BCrypt password hashing
- Real-time payment risk analysis
- Risk score and level: Low, Medium, or High
- Smart recommendations: Allow, Verify, or Block & Verify
- Fraud signals include:
  - Transaction amount
  - Merchant trust
  - Payment city
  - New or known device
  - Failed OTP attempts
  - Rapid repeat payments
- Random Forest machine-learning model using Apache Spark MLlib
- PostgreSQL storage for users and payment-check history
- Twilio SMS alerts for high-risk transactions
- Browser notifications and transaction activity history
- Responsive interface for desktop, tablet, and mobile

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite, JavaScript, HTML, CSS |
| Backend | Scala, HTTP4s REST API |
| Machine Learning | Apache Spark, Spark MLlib, Random Forest Classifier |
| Database | PostgreSQL, JDBC |
| Security | BCrypt password hashing |
| Alerts | Twilio SMS, Browser Notifications |
| Tools | Git, GitHub, npm, sbt, Java 17, VS Code |

## Project Structure

```text
SecurePayGuard/
├── data/                     # Transaction and customer CSV datasets
├── frontend/                 # React + Vite frontend
├── src/main/scala/
│   └── com/frauddetector/
│       ├── ApiServer.scala   # REST API and database logic
│       └── FraudDetector.scala # Spark ML model training
├── build.sbt                 # Scala/Spark dependencies
└── README.md
```

## Prerequisites

- Java 17
- sbt
- Node.js and npm
- PostgreSQL
- Twilio account (optional, for SMS alerts)

## Setup and Run

### 1. Clone the repository

```bash
git clone https://github.com/prateeksinghh7/SecurePayGuard.git
cd SecurePayGuard
```

### 2. Set up PostgreSQL

Create a PostgreSQL database named `frauddb` and update the database credentials in the backend configuration if required.

### 3. Train the machine-learning model

```bash
sbt "runMain com.frauddetector.FraudDetector"
```

### 4. Start the backend API

```bash
sbt "runMain com.frauddetector.ApiServer"
```

The API runs on:

```text
http://localhost:8080
```

### 5. Start the frontend

Open a new terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the URL shown by Vite, usually:

```text
http://localhost:5173
```

## Risk Detection Flow

```text
Payment Details
      ↓
Risk Signal Analysis
      ↓
Random Forest ML Model + Rule-Based Checks
      ↓
Risk Score and Risk Level
      ↓
Allow / Verify / Block & Verify
      ↓
Save Result in PostgreSQL + Send Alert
```

## Team Phoenix

- Prateek Singh — 12523638
- Diya Sharma — 12513744
- Aditya Chaturvedi — 12519223

## Note

Secrets such as Twilio credentials and local environment files are excluded from this repository for security.
