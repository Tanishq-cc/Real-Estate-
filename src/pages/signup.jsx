
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, Home } from "lucide-react";
import { apiUrl } from "../api";

function Signup() {
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(0);
  const [completed, setCompleted] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: ""
  });

  const handleChange = (e) => {
    setError("");
    setSuccess("");
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  useEffect(() => {
    if (!otpSent || resendCountdown === 0) {
      return undefined;
    }

    const timer = setTimeout(() => {
      setResendCountdown((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [otpSent, resendCountdown]);

  const sendVerificationCode = async () => {
    const response = await fetch(apiUrl("/api/auth/signup"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: formData.name,
        email: formData.email,
        password: formData.password,
      }),
    });
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Could not send verification code.");
    }

    setOtpSent(true);
    setResendCountdown(60);
    setSuccess(`A verification code has been sent to ${formData.email}.`);
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    try {
      if (!otpSent) {
        if (formData.password !== formData.confirmPassword) {
          setError("Passwords do not match.");
          return;
        }

        await sendVerificationCode();
        return;
      }

      const response = await fetch(apiUrl("/api/auth/verify-otp"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: formData.email,
          otp: formData.otp,
        }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not verify the code.");
      }

      setSuccess("Email verified and account created. You can now log in.");
      setCompleted(true);
    } catch (requestError) {
      setError(requestError.message || "Unable to reach the signup service.");
    }
  };

  const handleResend = async () => {
    setError("");
    setSuccess("");
    try {
      await sendVerificationCode();
      setFormData({ ...formData, otp: "" });
    } catch (requestError) {
      setError(requestError.message || "Could not resend the verification code.");
    }
  };

  return (
    <div className="auth-container">

      <div className="auth-image">
        <div className="auth-overlay">
          <h1>Your New Home Starts Here</h1>
          <p>Create an account and discover your perfect property.</p>
        </div>
      </div>

      <div className="auth-form-container">
        <div className="auth-form">

          <Link to="/" className="auth-logo">
            <Home size={28} /> EstateHub
          </Link>

          <h2>Create Account</h2>

          <p className="auth-subtitle">
            Join EstateHub and find your dream property.
          </p>

          {error && <p className="auth-message auth-error" role="alert">{error}</p>}
          {success && <p className="auth-message auth-success" role="status">{success}</p>}

          {!completed && (
            <form onSubmit={handleSignup}>
              {!otpSent ? (
                <>
                  <label htmlFor="signup-name">Full Name</label>
                  <input
                    id="signup-name"
                    type="text"
                    name="name"
                    placeholder="Enter your full name"
                    value={formData.name}
                    onChange={handleChange}
                    maxLength="100"
                    required
                  />

                  <label htmlFor="signup-email">Email Address</label>
                  <input
                    id="signup-email"
                    type="email"
                    name="email"
                    placeholder="Enter your email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                  />

                  <label htmlFor="signup-password">Password</label>
                  <div className="password-field">
                    <input
                      id="signup-password"
                      type={showPassword ? "text" : "password"}
                      name="password"
                      placeholder="Create password"
                      value={formData.password}
                      onChange={handleChange}
                      minLength="8"
                      maxLength="72"
                      required
                    />

                    <button
                      type="button"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff /> : <Eye />}
                    </button>
                  </div>

                  <label htmlFor="signup-confirm-password">Confirm Password</label>
                  <input
                    id="signup-confirm-password"
                    type="password"
                    name="confirmPassword"
                    placeholder="Confirm your password"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    minLength="8"
                    maxLength="72"
                    required
                  />
                </>
              ) : (
                <>
                  <label htmlFor="signup-otp">Email verification code</label>
                  <input
                    id="signup-otp"
                    type="text"
                    name="otp"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength="6"
                    placeholder="Enter the 6-digit code"
                    value={formData.otp || ""}
                    onChange={handleChange}
                    required
                  />
                  <button
                    type="button"
                    className="auth-secondary"
                    disabled={resendCountdown > 0}
                    onClick={handleResend}
                  >
                    {resendCountdown > 0
                      ? `Resend code in ${resendCountdown}s`
                      : "Resend verification code"}
                  </button>
                  <button
                    type="button"
                    className="auth-secondary"
                    onClick={() => {
                      setOtpSent(false);
                      setResendCountdown(0);
                      setFormData({ ...formData, otp: "" });
                      setSuccess("");
                    }}
                  >
                    Change signup details
                  </button>
                </>
              )}

              <button type="submit" className="auth-submit">
                {otpSent ? "Verify Email" : "Send Verification Code"}
              </button>
            </form>
          )}

          {completed && (
            <p className="auth-switch">
              <Link to="/login">Continue to login</Link>
            </p>
          )}

          <p className="auth-switch">
            Already have an account? <Link to="/login">Login</Link>
          </p>

        </div>
      </div>
    </div>
  );
}

export default Signup;
