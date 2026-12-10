import React, { useState } from 'react';
import Logo from '../components/common/Logo';

export function Header({
  onRegister,
  onAdvertiserRegister,
  onLogin,
  onMobileLogin,
  activeSession,
  onReturnToDashboard,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="public-header market-header container">
      <Logo />
      <nav className="desktop-nav">
        <a href="#cars">รถทั้งหมด</a>
        <a href="#buying">วิธีซื้อรถ</a>
        {activeSession ? (
          <button
            type="button"
            className="button small return-dashboard-btn"
            onClick={onReturnToDashboard}
            title={activeSession.label}
          >
            ← กลับไปแดชบอร์ด
          </button>
        ) : (
          <button className="button small marketplace-cta" onClick={onAdvertiserRegister}>
            ลงขายรถกับเรา
          </button>
        )}
      </nav>

      <div className="mobile-header-actions">
        {activeSession && (
          <button
            type="button"
            className="mobile-dashboard-pill"
            onClick={onReturnToDashboard}
          >
            ← แดชบอร์ด
          </button>
        )}
        <button
          className="mobile-menu-toggle"
          type="button"
          aria-label="เปิดเมนูหลัก"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen(!mobileOpen)}
        >
          <span aria-hidden="true">☰</span>เมนู
        </button>
      </div>

      {mobileOpen && (
        <nav id="mobile-main-menu" className="mobile-main-menu" aria-label="เมนูหลักบนมือถือ">
          {activeSession && (
            <button
              type="button"
              className="mobile-menu-dashboard-btn"
              onClick={() => {
                setMobileOpen(false);
                onReturnToDashboard();
              }}
            >
              ← กลับไปแดชบอร์ด ({activeSession.label})
            </button>
          )}
          <a href="#cars" onClick={() => setMobileOpen(false)}>
            รถทั้งหมด
          </a>
          <a href="#buying" onClick={() => setMobileOpen(false)}>
            วิธีซื้อรถ
          </a>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onAdvertiserRegister();
            }}
          >
            ลงขายรถกับเรา
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onRegister();
            }}
          >
            สมัครนายหน้า
          </button>
          {!activeSession && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onMobileLogin();
              }}
            >
              เข้าสู่ระบบ
            </button>
          )}
        </nav>
      )}
    </header>
  );
}

export default Header;
