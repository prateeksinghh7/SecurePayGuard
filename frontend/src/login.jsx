import { useState } from "react"
import "./login.css"

function Login({ onLogin }) {
  const [mode, setMode] = useState("signin")
  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const isSignup = mode === "signup"

  async function handleSubmit(event) {
    event.preventDefault()
    setError("")
    setLoading(true)

    try {
      const response = await fetch(
        isSignup ? "/api/auth/register" : "/api/auth/login",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(
            isSignup
              ? {
                  fullName,
                  email,
                  password,
                }
              : {
                  email,
                  password,
                }
          ),
        }
      )

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to continue. Please try again.")
      }

      onLogin({
        email,
        fullName: data.fullName || fullName,
      })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  function switchMode(nextMode) {
    setMode(nextMode)
    setError("")
  }

  return (
    <main className="shop-login">
      <nav className="shop-login-nav">
        <div className="shop-logo">
          <span className="shop-logo-mark">⌬</span>

          <span>
            SecurePay<span>Guard</span>
          </span>
        </div>

        <p>
          Payment protection
          <span className="nav-dot" />
          Fraud risk analysis
        </p>
      </nav>

      <section className="shop-login-grid">
        <section className="shop-login-showcase">
          <p className="login-label">SMART PAYMENT PROTECTION</p>

          <h1>
            Pay with
            <br />
            <span>confidence.</span>
          </h1>

          <p className="login-intro">
            Check every payment using device, merchant, OTP, and transaction
            behaviour signals—not only the amount.
          </p>

          <div className="login-visual">
            <div className="visual-main-card">
              <div className="visual-card-top">
                <span>LIVE PAYMENT CHECK</span>
                <b>SECURE</b>
              </div>

              <strong>₹2,00,000</strong>

              <div className="visual-card-bottom">
                <div>
                  <small>Merchant</small>
                  <span>Apple Store</span>
                </div>

                <div>
                  <small>Risk score</small>
                  <span className="safe-score">0 / 100</span>
                </div>
              </div>
            </div>

            <div className="visual-floating-card risk-card">
              <span>⚠</span>
              <div>
                <small>Risk engine</small>
                <strong>Multi-signal check</strong>
              </div>
            </div>

            <div className="visual-floating-card device-card">
              <span>✓</span>
              <div>
                <small>Trusted device</small>
                <strong>Verified</strong>
              </div>
            </div>

            <span className="shape shape-one" />
            <span className="shape shape-two" />
            <span className="shape shape-three" />
          </div>

          <div className="login-benefits">
            <div>
              <span>✓</span>
              Real-time risk score
            </div>

            <div>
              <span>✓</span>
              Safer payment decisions
            </div>
          </div>
        </section>

        <section className="shop-login-card">
          <div className="login-card-heading">
            <p>{isSignup ? "CREATE ACCOUNT" : "SECURE ACCESS"}</p>

            <h2>
              {isSignup ? "Start protecting payments." : "Welcome back."}
            </h2>

            <span>
              {isSignup
                ? "Create your account to use the fraud risk checker."
                : "Sign in to check a transaction safely."}
            </span>
          </div>

          <div className="login-tabs">
            <button
              className={!isSignup ? "active" : ""}
              onClick={() => switchMode("signin")}
              type="button"
            >
              Sign in
            </button>

            <button
              className={isSignup ? "active" : ""}
              onClick={() => switchMode("signup")}
              type="button"
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            {isSignup && (
              <label>
                Full name

                <input
                  type="text"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  placeholder="e.g. Prateek Singh"
                  required
                />
              </label>
            )}

            <label>
              Email address

              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
              />
            </label>

            <label>
              Password

              <div className="password-wrap">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  minLength="6"
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </label>

            {error && <p className="login-error">{error}</p>}

            <button className="login-submit" type="submit" disabled={loading}>
              {loading
                ? "Please wait..."
                : isSignup
                  ? "Create secure account"
                  : "Sign in securely"}

              {!loading && <span>→</span>}
            </button>
          </form>

          <p className="login-security-note">
            Your password is stored securely as a hash, never as plain text.
          </p>
        </section>
      </section>

      <footer className="shop-login-footer">
        Copyright © 2026 All Rights Reserved by Team Phoenix
        <span>(Prateek Singh, Diya Sharma and Aditya Chaturvedi)</span>
      </footer>
    </main>
  )
}

export default Login