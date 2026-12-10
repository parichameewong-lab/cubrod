import React from 'react';
import Logo from '../components/common/Logo';

export function AppShell({ role, name, tabs, activeTab, onTab, onGoHome, onLogout, children }) {
  return (
    <div className="app-shell">
      {/* Desktop Sidebar */}
      <aside className="sidebar">
        <Logo onClick={onGoHome} title="ไปหน้าประกาศหลัก" />
        <div className="role-chip">{role}</div>
        <nav>
          {tabs.map((item) => (
            <button
              key={item.id}
              className={activeTab === item.id ? 'active' : ''}
              onClick={() => onTab(item.id)}
            >
              <span>{item.icon}</span>
              {item.label}
            </button>
          ))}
          {onGoHome && (
            <button
              type="button"
              className="sidebar-home-link"
              onClick={onGoHome}
            >
              <span>🏠</span>
              ดูหน้าประกาศ
            </button>
          )}
        </nav>
        <div className="sidebar-user">
          <div className="user-avatar">{name ? name[0] : 'U'}</div>
          <div>
            <strong>{name}</strong>
            <small>ดูโปรไฟล์</small>
          </div>
          <button type="button" onClick={onLogout} title="ออกจากระบบ">
            ↪
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="app-main">
        <header className="app-header">
          <Logo compact onClick={onGoHome} title="ไปหน้าประกาศหลัก" />
          <div className="app-header-status">
            <span className="status-dot" /> ระบบต้นแบบ
          </div>
          <div className="app-header-actions">
            {onGoHome && (
              <button type="button" className="header-home-btn" onClick={onGoHome}>
                🏠 ดูหน้าประกาศ
              </button>
            )}
            <button type="button" onClick={onLogout}>
              ออกจากระบบ
            </button>
          </div>
        </header>

        {children}
      </div>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav className="bottom-nav">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            className={activeTab === item.id ? 'active' : ''}
            onClick={() => onTab(item.id)}
          >
            <span>{item.icon}</span>
            <small>{item.label}</small>
          </button>
        ))}
        {onGoHome && (
          <button
            type="button"
            className="bottom-nav-home"
            onClick={onGoHome}
          >
            <span>🏠</span>
            <small>หน้าประกาศ</small>
          </button>
        )}
      </nav>
    </div>
  );
}

export default AppShell;
