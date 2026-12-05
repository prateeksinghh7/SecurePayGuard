import { useEffect, useMemo, useRef, useState } from "react";
import Login from "./login";
import "./App.css";

const initialForm = {
  amount: "",
  merchant: "",
  city: "",
  deviceKnown: "yes",
  merchantTrusted: "yes",
  otpFailures: "0",
  rapidPayments: "no",
};

const themes = [
  { id: "cream", name: "Cream", color: "#f7f4ec" },
  { id: "lavender", name: "Lavender", color: "#eee8ff" },
  { id: "mint", name: "Mint", color: "#e5f4df" },
];

const navItems = [
  { id: "home", label: "Home" },
  { id: "activity", label: "Activity" },
  { id: "help", label: "Help centre" },
];

const learningGuides = [
  {
    icon: "OTP",
    title: "OTP scams",
    text: "Banks never ask for your OTP, PIN, CVV or password over a call, message or email.",
  },
  {
    icon: "UPI",
    title: "UPI collect requests",
    text: "Receiving money never requires entering your UPI PIN. Entering a PIN authorises a payment.",
  },
  {
    icon: "QR",
    title: "QR code scams",
    text: "Scanning a QR code can start a payment. Do not scan one to receive money from someone.",
  },
  {
    icon: "LINK",
    title: "Phishing links",
    text: "Avoid unknown links or APK files. Verify a merchant through its official website or app.",
  },
];

function getRoute() {
  const route = window.location.hash.replace("#/", "");

  return ["home", "protection", "activity", "help"].includes(route)
    ? route
    : "home";
}

function getSavedValue(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback));
  } catch {
    return fallback;
  }
}

function setSavedValue(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function formatAmount(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN")}`;
}

function getInitials(name = "") {
  const words = name.trim().split(" ").filter(Boolean);

  return words.length
    ? words.slice(0, 2).map((word) => word[0]).join("").toUpperCase()
    : "SP";
}

function riskClass(level = "") {
  const value = level.toLowerCase();

  if (value.includes("high")) return "high";
  if (value.includes("verify") || value.includes("medium")) return "verify";

  return "safe";
}

function riskIcon(level = "") {
  const value = level.toLowerCase();

  if (value.includes("high")) return "!";
  if (value.includes("verify") || value.includes("medium")) return "?";

  return "✓";
}

function handleTilt(event) {
  const element = event.currentTarget;
  const bounds = element.getBoundingClientRect();
  const pointerX = (event.clientX - bounds.left) / bounds.width;
  const pointerY = (event.clientY - bounds.top) / bounds.height;

  element.style.setProperty("--tilt-x", `${(0.5 - pointerY) * 10}deg`);
  element.style.setProperty("--tilt-y", `${(pointerX - 0.5) * 10}deg`);
  element.style.setProperty("--light-x", `${pointerX * 100}%`);
  element.style.setProperty("--light-y", `${pointerY * 100}%`);
}

function resetTilt(event) {
  const element = event.currentTarget;

  element.style.setProperty("--tilt-x", "0deg");
  element.style.setProperty("--tilt-y", "0deg");
  element.style.setProperty("--light-x", "50%");
  element.style.setProperty("--light-y", "50%");
}

const tiltEvents = {
  onPointerMove: handleTilt,
  onPointerLeave: resetTilt,
};

function AppHeader({
  route,
  navigate,
  user,
  searchText,
  setSearchText,
  profileOpen,
  setProfileOpen,
  notifications,
  notificationOpen,
  setNotificationOpen,
  markNotificationsRead,
}) {
  const userName = user?.fullName || user?.name || "SecurePayGuard User";
  const unreadCount = notifications.filter((item) => !item.read).length;

  return (
    <>
      <div className="announcement-bar">
        <span>SecurePayGuard is active</span>
        <span className="announcement-divider">•</span>
        <span>Real-time fraud detection for every payment</span>
      </div>

      <header className="shop-header">
        <button
          type="button"
          className="shop-logo"
          onClick={() => navigate("home")}
        >
          <span className="shop-logo-mark">◇</span>
          <span>
            SecurePay<span>Guard</span>
          </span>
        </button>

        <nav className="shop-nav">
          {navItems.map((item) => (
            <button
              type="button"
              key={item.id}
              className={route === item.id ? "nav-active" : ""}
              onClick={() => navigate(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="shop-header-actions">
          <label className="header-search">
            <span>⌕</span>
            <input
              value={searchText}
              onFocus={() => navigate("activity")}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Search activity"
            />
          </label>

          <div className="notification-wrap">
            <button
              type="button"
              className="notification-button"
              onClick={() => {
                setNotificationOpen((current) => !current);
                markNotificationsRead();
              }}
              aria-label="Open notifications"
            >
              ♧
              {unreadCount > 0 && <b>{unreadCount > 9 ? "9+" : unreadCount}</b>}
            </button>

            {notificationOpen && (
              <section className="notification-panel">
                <div className="notification-heading">
                  <strong>Notifications</strong>
                  <button
                    type="button"
                    onClick={() => navigate("activity")}
                  >
                    View activity
                  </button>
                </div>

                {notifications.length === 0 ? (
                  <p className="notification-empty">
                    No new security alerts yet.
                  </p>
                ) : (
                  notifications.slice(0, 4).map((notification) => (
                    <button
                      type="button"
                      className={`notification-item ${notification.type}`}
                      key={notification.id}
                      onClick={() => {
                        setNotificationOpen(false);
                        navigate(notification.route || "activity");
                      }}
                    >
                      <span>{notification.type === "high" ? "!" : "✓"}</span>
                      <div>
                        <strong>{notification.title}</strong>
                        <small>{notification.message}</small>
                      </div>
                    </button>
                  ))
                )}
              </section>
            )}
          </div>

          <button
            type="button"
            className={`profile-pill ${profileOpen ? "active" : ""}`}
            onClick={() => setProfileOpen(true)}
          >
            <span className="profile-avatar">{getInitials(userName)}</span>

            <span className="profile-pill-text">
              <small>Welcome back</small>
              <strong>{userName}</strong>
            </span>

            <span className="profile-caret">⌄</span>
          </button>
        </div>
      </header>
    </>
  );
}

function HomePage({
  navigate,
  overview,
  securityScore,
  trustedMerchants,
  trustedDevice,
  modelMetrics,
}) {
  return (
    <section className="page-shell home-page">
      <section className="commerce-hero">
        <div className="hero-text">
          <p className="hero-kicker">AI POWERED PAYMENT SECURITY</p>

          <h1>
            Shop, pay and
            <br />
            stay protected.
          </h1>

          <p>
            SecurePayGuard quietly checks payment behaviour, merchant trust,
            device details and suspicious activity before money leaves your
            account.
          </p>

          <div className="hero-actions">
            <button
              type="button"
              className="primary-shop-button"
              onClick={() => navigate("protection")}
            >
              Check a payment <span>→</span>
            </button>

            <button
              type="button"
              className="secondary-shop-button"
              onClick={() => navigate("activity")}
            >
              View activity
            </button>
          </div>
        </div>

        <div className="hero-showcase interactive-tilt hero-tilt" {...tiltEvents}>
          <div className="showcase-label">LIVE PROTECTION</div>

          <div className="shield-art">
            <div className="shield-ring ring-one" />
            <div className="shield-ring ring-two" />
            <div className="shield-core">◇</div>
          </div>

          <div className="floating-status status-safe">
            <span>✓</span>
            <div>
              <small>PAYMENT STATUS</small>
              <strong>Protected</strong>
            </div>
          </div>

          <div className="floating-status status-score">
            <small>SECURITY SCORE</small>
            <strong>{securityScore}/100</strong>
          </div>
        </div>
      </section>

      <section className="collection-section">
        <div className="collection-heading">
          <div>
            <p className="section-overline">EXPLORE PROTECTION</p>
            <h2>Everything you need to pay safely</h2>
          </div>

          <button type="button" onClick={() => navigate("help")}>
            See all features →
          </button>
        </div>

        <div className="feature-collection">
          <button
            type="button"
            className="feature-card lime-card interactive-tilt"
            {...tiltEvents}
            onClick={() => navigate("protection")}
          >
            <span className="feature-icon">⌁</span>
            <p>SMART CHECK</p>
            <h3>Check every payment before you send it.</h3>
            <span className="feature-arrow">→</span>
          </button>

          <button
            type="button"
            className="feature-card violet-card interactive-tilt"
            {...tiltEvents}
            onClick={() => navigate("help")}
          >
            <span className="feature-icon">◉</span>
            <p>LIVE ALERTS</p>
            <h3>Get an instant warning for risky activity.</h3>
            <span className="feature-arrow">→</span>
          </button>

          <button
            type="button"
            className="feature-card peach-card interactive-tilt"
            {...tiltEvents}
            onClick={() => navigate("activity")}
          >
            <span className="feature-icon">◷</span>
            <p>PAYMENT HISTORY</p>
            <h3>Keep every payment decision in one place.</h3>
            <span className="feature-arrow">→</span>
          </button>
        </div>
      </section>

      <section className="security-score-section">
        <div className="security-score-copy">
          <p className="section-overline">YOUR SECURITY SCORE</p>
          <h2>{securityScore}/100 protected</h2>
          <p>
            Your score improves when alerts are enabled, this device is trusted,
            and you save known merchants.
          </p>

          <button type="button" onClick={() => navigate("help")}>
            Learn safety tips →
          </button>
        </div>

        <div className="security-score-progress">
          <div className="score-circle">
            <strong>{securityScore}</strong>
            <span>SECURE SCORE</span>
          </div>

          <div className="security-check-list">
            <p>
              <span className={trustedDevice ? "done" : ""}>
                {trustedDevice ? "✓" : "○"}
              </span>
              Trusted device
            </p>
            <p>
              <span className={trustedMerchants.length ? "done" : ""}>
                {trustedMerchants.length ? "✓" : "○"}
              </span>
              Saved merchants
            </p>
            <p>
              <span className="done">✓</span>
              Real-time monitoring
            </p>
          </div>
        </div>
      </section>

      <section className="ml-model-section">
        <div className="ml-model-copy">
          <p className="section-overline">MACHINE LEARNING MODEL</p>
          <h2>Fraud predictions powered by data</h2>
          <p>
            The Logistic Regression model learns patterns from labelled payment
            data, including amount, transaction hour, merchant and location.
          </p>
        </div>

        {modelMetrics ? (
          <div className="ml-metric-grid">
            <article>
              <span>MODEL</span>
              <strong>{modelMetrics.model}</strong>
            </article>
            <article>
              <span>TEST ACCURACY</span>
              <strong>{(modelMetrics.accuracy * 100).toFixed(1)}%</strong>
            </article>
            <article>
              <span>AUC SCORE</span>
              <strong>{modelMetrics.auc.toFixed(3)}</strong>
            </article>
            <article>
              <span>TRAIN / TEST DATA</span>
              <strong>{modelMetrics.trainingRows} / {modelMetrics.testRows}</strong>
            </article>
          </div>
        ) : (
          <p className="ml-model-empty">
            Model metrics will appear after the fraud model is trained.
          </p>
        )}
      </section>

      <section className="quick-overview">
        <div>
          <p className="section-overline">YOUR PROTECTION OVERVIEW</p>
          <h2>Payment safety, at a glance</h2>
        </div>

        <div className="overview-cards">
          <article>
            <span className="overview-icon blue">⌁</span>
            <div>
              <strong>{overview.total}</strong>
              <p>Payments checked</p>
            </div>
          </article>

          <article>
            <span className="overview-icon green">✓</span>
            <div>
              <strong>{overview.safe}</strong>
              <p>Safe payments</p>
            </div>
          </article>

          <article>
            <span className="overview-icon yellow">!</span>
            <div>
              <strong>{overview.verify}</strong>
              <p>Need verification</p>
            </div>
          </article>

          <article>
            <span className="overview-icon red">△</span>
            <div>
              <strong>{overview.high}</strong>
              <p>High-risk alerts</p>
            </div>
          </article>
        </div>
      </section>
    </section>
  );
}

function ProtectionPage({
  form,
  updateForm,
  checkTransaction,
  loading,
  error,
  result,
  unlockAudio,
  trustedMerchants,
  saveMerchant,
}) {
  const isSavedMerchant = trustedMerchants.some(
    (merchant) => merchant.toLowerCase() === form.merchant.trim().toLowerCase(),
  );

  return (
    <section className="page-shell protection-page">
      <div className="page-heading">
        <p className="section-overline">PAYMENT CHECKOUT</p>
        <h1>Check a transaction</h1>
        <p>
          Add payment details below. SecurePayGuard will analyse the fraud
          signals through the connected Scala risk API.
        </p>
      </div>

      <section className="payment-workspace">
        <div className="workspace-heading">
          <div>
            <p className="section-overline">PAYMENT DETAILS</p>
            <h2>Review before you pay</h2>
          </div>

          <span className="secure-badge">● Secure connection</span>
        </div>

        <div className="checkout-grid">
          <form className="payment-form-card" onSubmit={checkTransaction}>
            <div className="form-title-row">
              <div>
                <span className="form-step">01</span>
                <strong>Payment information</strong>
              </div>

              <small>These details are used by the fraud engine</small>
            </div>

            <label className="full-width-field">
              Transaction amount

              <div className="amount-box">
                <span>₹</span>
                <input
                  type="number"
                  name="amount"
                  min="1"
                  value={form.amount}
                  onChange={updateForm}
                  placeholder="0"
                />
              </div>
            </label>

            <div className="form-grid">
              <label>
                Merchant / website
                <input
                  name="merchant"
                  value={form.merchant}
                  onChange={updateForm}
                  placeholder="e.g. Apple Store"
                />
              </label>

              <label>
                Payment city
                <input
                  name="city"
                  value={form.city}
                  onChange={updateForm}
                  placeholder="e.g. Mumbai"
                />
              </label>

              <label>
                Is this your usual device?
                <select
                  name="deviceKnown"
                  value={form.deviceKnown}
                  onChange={updateForm}
                >
                  <option value="yes">Yes — recognised device</option>
                  <option value="no">No — new device</option>
                </select>
              </label>

              <label>
                Do you trust this merchant?
                <select
                  name="merchantTrusted"
                  value={form.merchantTrusted}
                  onChange={updateForm}
                >
                  <option value="yes">Yes — trusted merchant</option>
                  <option value="no">No — unknown website</option>
                </select>
              </label>

              <label>
                Failed OTP attempts
                <select
                  name="otpFailures"
                  value={form.otpFailures}
                  onChange={updateForm}
                >
                  <option value="0">None</option>
                  <option value="1">1 attempt</option>
                  <option value="2">2 attempts</option>
                  <option value="3">3 or more attempts</option>
                </select>
              </label>

              <label>
                Rapid repeat payments?
                <select
                  name="rapidPayments"
                  value={form.rapidPayments}
                  onChange={updateForm}
                >
                  <option value="no">No</option>
                  <option value="yes">Yes</option>
                </select>
              </label>
            </div>

            <div className="merchant-save-row">
              <span>
                {isSavedMerchant
                  ? "✓ This merchant is saved as trusted"
                  : "Save known merchant for faster checks"}
              </span>

              {!isSavedMerchant && form.merchant.trim() && (
                <button
                  type="button"
                  onClick={() => saveMerchant(form.merchant)}
                >
                  Save merchant +
                </button>
              )}
            </div>

            {error && <p className="form-error">{error}</p>}

            <button
              type="submit"
              className="analyse-button"
              onClick={unlockAudio}
              disabled={loading}
            >
              {loading ? "Analysing payment..." : "Analyse payment"}
              <span>→</span>
            </button>
          </form>

          <aside className={`decision-cart ${result ? riskClass(result.riskLevel) : ""}`}>
            <div className="cart-topline">
              <div>
                <p className="section-overline">YOUR PAYMENT DECISION</p>
                <h3>{result ? result.riskLevel : "Waiting for payment"}</h3>
              </div>

              <span className="decision-status">
                {result ? riskIcon(result.riskLevel) : "◌"}
              </span>
            </div>

            {!result ? (
              <div className="empty-decision">
                <div className="empty-bag-icon">◇</div>
                <strong>Your safe checkout starts here.</strong>
                <p>
                  Fill payment details and SecurePayGuard will check the risk
                  signals in seconds.
                </p>
              </div>
            ) : (
              <>
                <div className="risk-score-card">
                  <span>RISK SCORE</span>
                  <strong>
                    {result.riskScore}
                    <small>/100</small>
                  </strong>

                  <div className="risk-meter">
                    <span
                      style={{
                        width: `${Math.min(Number(result.riskScore || 0), 100)}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="recommendation-card">
                  <span>RECOMMENDED ACTION</span>
                  <strong>{result.recommendedAction}</strong>
                  <p>{result.message}</p>
                </div>

                <div className="signal-card">
                  <span>SIGNALS DETECTED</span>

                  {result.reasons?.length ? (
                    result.reasons.map((reason) => <p key={reason}>✦ {reason}</p>)
                  ) : (
                    <p>✦ Known and trusted payment pattern</p>
                  )}
                </div>

                {riskClass(result.riskLevel) === "high" && (
                  <div className="emergency-action-box">
                    <strong>Act immediately</strong>
                    <p>
                      If money was sent, call the Cyber Financial Fraud Helpline
                      and report the incident without delay.
                    </p>

                    <div>
                      <a href="tel:1930">Call 1930</a>
                      <a
                        href="https://cybercrime.gov.in/"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Report online
                      </a>
                    </div>
                  </div>
                )}

                <div className="total-payment">
                  <span>PAYMENT BEING ANALYSED</span>
                  <strong>{formatAmount(result.amount)}</strong>
                </div>
              </>
            )}
          </aside>
        </div>
      </section>
    </section>
  );
}

function ActivityPage({
  history,
  searchText,
  navigate,
  filter,
  setFilter,
  exportHistory,
  clearHistory,
}) {
  const visibleHistory = history.filter((item) => {
    const matchesSearch = `${item.merchant} ${item.city} ${item.riskLevel}`
      .toLowerCase()
      .includes(searchText.toLowerCase());

    const matchesFilter =
      filter === "all" || riskClass(item.riskLevel) === filter;

    return matchesSearch && matchesFilter;
  });

  return (
    <section className="page-shell activity-page">
      <div className="page-heading">
        <p className="section-overline">PAYMENT HISTORY</p>
        <h1>Your activity</h1>
        <p>
          Review past payment decisions, filter risky activity and download a
          record of your security checks.
        </p>
      </div>

      <section className="activity-section activity-page-list">
        <div className="collection-heading">
          <div>
            <p className="section-overline">RECENT ACTIVITY</p>
            <h2>Your latest payment checks</h2>
          </div>

          <div className="activity-actions">
            <button type="button" onClick={exportHistory} disabled={!history.length}>
              Download CSV
            </button>

            <button
              type="button"
              className="clear-history-button"
              onClick={clearHistory}
              disabled={!history.length}
            >
              Clear history
            </button>
          </div>
        </div>

        <div className="activity-filters">
          {[
            ["all", "All payments"],
            ["safe", "Safe"],
            ["verify", "Verify"],
            ["high", "High risk"],
          ].map(([id, label]) => (
            <button
              type="button"
              key={id}
              onClick={() => setFilter(id)}
              className={filter === id ? "active" : ""}
            >
              {label}
            </button>
          ))}
        </div>

        {visibleHistory.length === 0 ? (
          <div className="empty-history">
            <strong>No payment checks found.</strong>
            <p>Once you analyse a payment, it will be saved here.</p>

            <button
              type="button"
              className="primary-shop-button"
              onClick={() => navigate("protection")}
            >
              Check a payment <span>→</span>
            </button>
          </div>
        ) : (
          <div className="activity-list">
            {visibleHistory.map((item) => (
              <article className="activity-row" key={item.id}>
                <span className={`activity-icon ${riskClass(item.riskLevel)}`}>
                  {riskIcon(item.riskLevel)}
                </span>

                <div className="activity-merchant">
                  <strong>{item.merchant}</strong>
                  <span>
                    {item.city} · {item.checkedAt}
                  </span>
                </div>

                <strong className="activity-amount">
                  {formatAmount(item.amount)}
                </strong>

                <span className={`risk-tag ${riskClass(item.riskLevel)}`}>
                  {item.riskLevel}
                </span>

                <span className="activity-score">{item.riskScore}/100</span>
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}

function HelpPage() {
  const helpCards = [
    {
      icon: "1930",
      title: "Cyber financial fraud",
      text: "Report online financial fraud immediately and request urgent help.",
      action: "Call 1930",
      href: "tel:1930",
      type: "urgent",
    },
    {
      icon: "⌁",
      title: "Cyber Crime Portal",
      text: "File and track a cybercrime complaint using the official portal.",
      action: "Open portal",
      href: "https://cybercrime.gov.in/",
      type: "primary",
    },
    {
      icon: "1915",
      title: "Consumer Helpline",
      text: "Get consumer complaint support for payment and marketplace issues.",
      action: "Call 1915",
      href: "tel:1915",
      type: "primary",
    },
    {
      icon: "112",
      title: "Emergency response",
      text: "Emergency help from police, fire and health services.",
      action: "Call 112",
      href: "tel:112",
      type: "urgent",
    },
  ];

  return (
    <section className="page-shell help-page">
      <div className="help-hero">
        <p className="section-overline">OFFICIAL SUPPORT CENTRE</p>
        <h1>Need help with fraud or a suspicious payment?</h1>
        <p>
          Contact your bank immediately if money was sent. Then call the
          national financial cyber-fraud helpline or report through the
          Government of India cybercrime portal.
        </p>

        <a className="emergency-call-button" href="tel:1930">
          Report cyber fraud now — Call 1930 <span>→</span>
        </a>
      </div>

      <section className="report-steps">
        <p className="section-overline">WHAT TO DO FIRST</p>

        <div className="step-grid">
          <article>
            <span>01</span>
            <h3>Call your bank</h3>
            <p>Block suspicious cards, UPI access or transactions quickly.</p>
          </article>

          <article>
            <span>02</span>
            <h3>Call 1930</h3>
            <p>Report the financial cyber fraud and note your reference number.</p>
          </article>

          <article>
            <span>03</span>
            <h3>Report online</h3>
            <p>Submit details and available evidence at cybercrime.gov.in.</p>
          </article>
        </div>
      </section>

      <section className="help-directory">
        <div className="collection-heading">
          <div>
            <p className="section-overline">GOVERNMENT HELP DIRECTORY</p>
            <h2>Official national support channels</h2>
          </div>
        </div>

        <div className="help-card-grid">
          {helpCards.map((card) => (
            <article className={`help-card ${card.type}`} key={card.title}>
              <span className="help-card-icon">{card.icon}</span>
              <h3>{card.title}</h3>
              <p>{card.text}</p>

              <a
                href={card.href}
                target={card.href.startsWith("http") ? "_blank" : undefined}
                rel="noreferrer"
              >
                {card.action} →
              </a>
            </article>
          ))}
        </div>
      </section>

      <section className="learning-section">
        <div className="collection-heading">
          <div>
            <p className="section-overline">FRAUD LEARNING CENTRE</p>
            <h2>Learn how to recognise scams</h2>
          </div>
        </div>

        <div className="learning-grid">
          {learningGuides.map((guide) => (
            <article key={guide.title}>
              <span>{guide.icon}</span>
              <h3>{guide.title}</h3>
              <p>{guide.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="consumer-contact-box">
        <div>
          <p className="section-overline">NATIONAL CONSUMER HELPLINE</p>
          <h2>Additional complaint options</h2>
          <p>
            1800-11-4000 · WhatsApp/SMS: +91 8800001915 · Email:{" "}
            <a href="mailto:nch-ca@gov.in">nch-ca@gov.in</a>
          </p>
        </div>

        <a
          href="https://consumerhelpline.gov.in/"
          target="_blank"
          rel="noreferrer"
          className="secondary-shop-button"
        >
          Open Consumer Helpline
        </a>
      </section>
    </section>
  );
}

function ProfileDrawer({
  user,
  theme,
  setTheme,
  soundEnabled,
  setSoundEnabled,
  trustedDevice,
  setTrustedDevice,
  trustedMerchants,
  onClose,
  onLogout,
}) {
  const userName = user?.fullName || user?.name || "SecurePayGuard User";

  return (
    <div className="profile-overlay" onClick={onClose} role="presentation">
      <aside
        className="profile-drawer"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="drawer-header">
          <div>
            <p className="section-overline">ACCOUNT SETTINGS</p>
            <h2>Your profile</h2>
          </div>

          <button type="button" className="drawer-close" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="drawer-user-card">
          <span className="drawer-avatar">{getInitials(userName)}</span>
          <div>
            <strong>{userName}</strong>
            <span>{user?.email || "SecurePayGuard member"}</span>
          </div>
        </div>

        <section className="drawer-section">
          <p className="drawer-label">SELECT THEME</p>

          <div className="theme-picker">
            {themes.map((item) => (
              <button
                type="button"
                key={item.id}
                onClick={() => setTheme(item.id)}
                className={`theme-choice ${theme === item.id ? "selected" : ""}`}
              >
                <i style={{ background: item.color }} />
                <span>{item.name}</span>
                {theme === item.id && <b>✓</b>}
              </button>
            ))}
          </div>
        </section>

        <section className="drawer-section setting-row">
          <div>
            <strong>High-risk alert sound</strong>
            <span>Play alert audio for high-risk transactions.</span>
          </div>

          <button
            type="button"
            className={`sound-switch ${soundEnabled ? "on" : ""}`}
            onClick={() => setSoundEnabled((current) => !current)}
          >
            <span />
          </button>
        </section>

        <section className="drawer-section setting-row">
          <div>
            <strong>Trust this device</strong>
            <span>This browser will be marked as a recognised device.</span>
          </div>

          <button
            type="button"
            className={`sound-switch ${trustedDevice ? "on" : ""}`}
            onClick={() => setTrustedDevice((current) => !current)}
          >
            <span />
          </button>
        </section>

        <section className="drawer-section saved-merchant-section">
          <p className="drawer-label">SAVED MERCHANTS</p>

          {trustedMerchants.length ? (
            trustedMerchants.map((merchant) => (
              <span className="saved-merchant-pill" key={merchant}>
                ✓ {merchant}
              </span>
            ))
          ) : (
            <p>No trusted merchant saved yet.</p>
          )}
        </section>

        <button type="button" className="logout-button" onClick={onLogout}>
          Sign out <span>→</span>
        </button>
      </aside>
    </div>
  );
}

function FraudChecker({ user, onLogout }) {
  const [route, setRoute] = useState(getRoute);
  const [form, setForm] = useState(initialForm);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState(() =>
    getSavedValue("securepay-history", []),
  );
  const [notifications, setNotifications] = useState(() =>
    getSavedValue("securepay-notifications", []),
  );
  const [trustedMerchants, setTrustedMerchants] = useState(() =>
    getSavedValue("securepay-trusted-merchants", []),
  );
  const [trustedDevice, setTrustedDevice] = useState(() =>
    getSavedValue("securepay-trusted-device", false),
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [searchText, setSearchText] = useState("");
  const [filter, setFilter] = useState("all");
  const [theme, setTheme] = useState(
    localStorage.getItem("securepay-theme") || "cream",
  );
  const [modelMetrics, setModelMetrics] = useState(null);

  const alertAudioRef = useRef(null);

  const overview = useMemo(() => {
    const safe = history.filter(
      (item) => riskClass(item.riskLevel) === "safe",
    ).length;

    const verify = history.filter(
      (item) => riskClass(item.riskLevel) === "verify",
    ).length;

    const high = history.filter(
      (item) => riskClass(item.riskLevel) === "high",
    ).length;

    return { total: history.length, safe, verify, high };
  }, [history]);

  const securityScore = useMemo(() => {
    const merchantScore = Math.min(trustedMerchants.length * 5, 15);
    const deviceScore = trustedDevice ? 15 : 0;
    const soundScore = soundEnabled ? 10 : 0;
    const activityScore = Math.min(history.length * 3, 18);

    return Math.min(42 + merchantScore + deviceScore + soundScore + activityScore, 100);
  }, [trustedMerchants, trustedDevice, soundEnabled, history]);

  useEffect(() => {
    localStorage.setItem("securepay-theme", theme);
  }, [theme]);

  useEffect(() => {
    setSavedValue("securepay-history", history);
  }, [history]);

  useEffect(() => {
    setSavedValue("securepay-notifications", notifications);
  }, [notifications]);

  useEffect(() => {
    setSavedValue("securepay-trusted-merchants", trustedMerchants);
  }, [trustedMerchants]);

  useEffect(() => {
    setSavedValue("securepay-trusted-device", trustedDevice);
  }, [trustedDevice]);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/ml/metrics")
      .then((response) => {
        if (!response.ok) throw new Error("ML metrics are not available yet.");
        return response.json();
      })
      .then((data) => {
        if (!cancelled) setModelMetrics(data);
      })
      .catch(() => {
        if (!cancelled) setModelMetrics(null);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const syncRoute = () => setRoute(getRoute());

    window.addEventListener("hashchange", syncRoute);

    return () => window.removeEventListener("hashchange", syncRoute);
  }, []);

  function navigate(page) {
    window.location.hash = `/${page}`;
    setRoute(page);
    setNotificationOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updateForm(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  function addNotification(notification) {
    setNotifications((current) => [
      {
        id: Date.now(),
        read: false,
        route: "activity",
        ...notification,
      },
      ...current,
    ].slice(0, 20));
  }

  function markNotificationsRead() {
    setNotifications((current) =>
      current.map((item) => ({ ...item, read: true })),
    );
  }

  function requestBrowserNotificationPermission() {
    if (
      "Notification" in window &&
      Notification.permission === "default"
    ) {
      Notification.requestPermission();
    }
  }

  function showBrowserFraudAlert(paymentResult) {
    if (
      !("Notification" in window) ||
      Notification.permission !== "granted"
    ) {
      return;
    }

    new Notification("SecurePayGuard: High-risk payment", {
      body: `${formatAmount(paymentResult.amount)} at ${paymentResult.merchant}. ${paymentResult.recommendedAction}`,
      tag: "securepay-high-risk-alert",
      requireInteraction: true,
    });
  }

  function saveMerchant(merchantName) {
    const merchant = merchantName.trim();

    if (!merchant) return;

    setTrustedMerchants((current) => {
      const exists = current.some(
        (item) => item.toLowerCase() === merchant.toLowerCase(),
      );

      if (exists) return current;

      return [...current, merchant];
    });
  }

  async function unlockAudio() {
    if (!soundEnabled || !alertAudioRef.current) return;

    try {
      alertAudioRef.current.muted = true;
      await alertAudioRef.current.play();
      alertAudioRef.current.pause();
      alertAudioRef.current.currentTime = 0;
      alertAudioRef.current.muted = false;
    } catch {
      // Browser can require one more user interaction.
    }
  }

  async function checkTransaction(event) {
    event.preventDefault();

    if (!form.amount || Number(form.amount) <= 0) {
      setError("Please enter a valid payment amount.");
      return;
    }

    if (!form.merchant.trim() || !form.city.trim()) {
      setError("Merchant name and city are required.");
      return;
    }

    // The permission prompt must come directly from the Analyse payment click.
    requestBrowserNotificationPermission();

    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/payment/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userEmail: user?.email || "",
          amount: Number(form.amount),
          merchant: form.merchant.trim(),
          city: form.city.trim(),
          deviceKnown: form.deviceKnown === "yes",
          merchantTrusted: form.merchantTrusted === "yes",
          otpFailures: Number(form.otpFailures),
          rapidPayments: form.rapidPayments === "yes",
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to analyse this payment.");
      }

      const paymentResult = {
        id: Date.now(),
        merchant: form.merchant.trim(),
        city: form.city.trim(),
        amount: Number(form.amount),
        riskLevel: data.riskLevel || "LOW RISK",
        riskScore: Number(data.riskScore || 0),
        recommendedAction: data.recommendedAction || "PAYMENT ALLOWED",
        message: data.message || "Payment checked successfully.",
        reasons: data.reasons || [],
        checkedAt: new Date().toLocaleString("en-IN", {
          day: "2-digit",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      setResult(paymentResult);
      setHistory((current) => [paymentResult, ...current].slice(0, 20));

      const isHighRisk = riskClass(paymentResult.riskLevel) === "high";

      addNotification({
        type: isHighRisk ? "high" : "safe",
        title: isHighRisk ? "High-risk payment detected" : "Payment checked safely",
        message: `${paymentResult.merchant} · ${formatAmount(paymentResult.amount)}`,
      });

      if (isHighRisk) {
        showBrowserFraudAlert(paymentResult);
      }

      if (isHighRisk && soundEnabled && alertAudioRef.current) {
        try {
          alertAudioRef.current.currentTime = 0;
          await alertAudioRef.current.play();
        } catch {
          console.log("Browser audio permission required.");
        }
      }
    } catch (requestError) {
      setError(requestError.message || "Could not connect to the risk engine.");
    } finally {
      setLoading(false);
    }
  }

  function exportHistory() {
  if (!history.length) {
    alert("No payment history available to download.");
    return;
  }

  const rows = [
    ["Merchant", "City", "Amount", "Risk Level", "Risk Score", "Checked At"],
    ...history.map((item) => [
      item.merchant || "",
      item.city || "",
      item.amount || "",
      item.riskLevel || "",
      item.riskScore || "",
      item.checkedAt || "",
    ]),
  ];

  const csv = rows
    .map((row) =>
      row
        .map((value) => `"${String(value).replace(/"/g, '""')}"`)
        .join(",")
    )
    .join("\n");

  const blob = new Blob([csv], {
    type: "text/csv;charset=utf-8",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `securepayguard-history-${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => URL.revokeObjectURL(url), 1000);

  alert("CSV downloaded successfully. Check your Downloads folder.");
}

  function clearHistory() {
    if (!history.length) return;

    const confirmed = window.confirm(
      "Clear all saved payment history from this browser?",
    );

    if (!confirmed) return;

    setHistory([]);
    setFilter("all");
  }

  return (
    <main className={`storefront-app theme-${theme}`}>
      <audio ref={alertAudioRef} src="/fraud-alert.mp3" preload="auto" />

      <AppHeader
        route={route}
        navigate={navigate}
        user={user}
        searchText={searchText}
        setSearchText={setSearchText}
        profileOpen={profileOpen}
        setProfileOpen={setProfileOpen}
        notifications={notifications}
        notificationOpen={notificationOpen}
        setNotificationOpen={setNotificationOpen}
        markNotificationsRead={markNotificationsRead}
      />

      {route === "home" && (
        <HomePage
          navigate={navigate}
          overview={overview}
          securityScore={securityScore}
          trustedMerchants={trustedMerchants}
          trustedDevice={trustedDevice}
          modelMetrics={modelMetrics}
        />
      )}

      {route === "protection" && (
        <ProtectionPage
          form={form}
          updateForm={updateForm}
          checkTransaction={checkTransaction}
          loading={loading}
          error={error}
          result={result}
          unlockAudio={unlockAudio}
          trustedMerchants={trustedMerchants}
          saveMerchant={saveMerchant}
        />
      )}

      {route === "activity" && (
        <ActivityPage
          history={history}
          searchText={searchText}
          navigate={navigate}
          filter={filter}
          setFilter={setFilter}
          exportHistory={exportHistory}
          clearHistory={clearHistory}
        />
      )}

      {route === "help" && <HelpPage />}

      <footer className="store-footer">
        <span>© 2026 Team Phoenix</span>
        <span>(Prateek Singh · Diya Sharma · Aditya Chaturvedi) </span> 
        <span>  </span>
      </footer>

      {profileOpen && (
        <ProfileDrawer
          user={user}
          theme={theme}

          setTheme={setTheme}
          soundEnabled={soundEnabled}
          setSoundEnabled={setSoundEnabled}
          trustedDevice={trustedDevice}
          setTrustedDevice={setTrustedDevice}
          trustedMerchants={trustedMerchants}
          onClose={() => setProfileOpen(false)}
          onLogout={onLogout}
        />
      )}
    </main>
  );
}

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("securepay-user") || "null");
    } catch {
      return null;
    }
  });

  function handleLogin(loggedInUser) {
    localStorage.setItem("securepay-user", JSON.stringify(loggedInUser));
    setUser(loggedInUser);
  }

  function handleLogout() {
    localStorage.removeItem("securepay-user");
    setUser(null);
  }

  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  return <FraudChecker user={user} onLogout={handleLogout} />;
}
