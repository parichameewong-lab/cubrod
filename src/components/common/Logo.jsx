import React from 'react';

export function Logo({ compact = false, onClick, title }) {
  const isClickable = typeof onClick === 'function';

  return (
    <div
      className={`logo-lockup cubrod-logo clubrod-logo${isClickable ? ' clickable' : ''}`}
      aria-label="CUBROD ชุมชนคนรถมือสอง"
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      title={title || (isClickable ? 'ไปหน้าประกาศหลัก' : undefined)}
      onClick={onClick}
      onKeyDown={
        isClickable
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      <span className="logo-mark">
        <span>C</span>
      </span>
      {!compact && (
        <span className="logo-word">
          CUB<span>ROD</span>
          <small>ชุมชนคนรถมือสอง</small>
        </span>
      )}
    </div>
  );
}

export default Logo;
