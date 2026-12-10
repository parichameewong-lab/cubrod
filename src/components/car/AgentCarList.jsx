import React, { useState } from 'react';
import { formatNumber } from '../../utils/formatters';

const STATUS_LABELS = {
  active: { text: 'พร้อมขาย', cls: 'success' },
  paused: { text: 'พักประกาศ', cls: 'warning' },
  sold: { text: 'ขายแล้ว', cls: 'neutral' },
  hidden: { text: 'ซ่อนประกาศ', cls: 'neutral' },
};

const formatDateTime = (isoString) => {
  if (!isoString) return '-';
  try {
    return new Date(isoString).toLocaleDateString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '-';
  }
};

export function AgentCarList({
  cars = [],
  shares = [],
  agent,
  onPreview,
  onDeleteShare,
  onGoHome,
}) {
  const [searchTerm, setSearchTerm] = useState('');

  const sharedItems = shares
    .map((share) => {
      const car = cars.find((c) => c.id === share.carId);
      return { share, car };
    })
    .filter(({ car }) => {
      if (!car) return false;
      if (!searchTerm.trim()) return true;
      return `${car.title} ${car.brand} ${car.model} ${car.year}`
        .toLowerCase()
        .includes(searchTerm.trim().toLowerCase());
    });

  const totalClicks = sharedItems.reduce((sum, item) => sum + Number(item.share.clickCount || 0), 0);
  const totalViews = sharedItems.reduce((sum, item) => sum + Number(item.share.viewCount || 0), 0);

  const handleDelete = (car) => {
    if (!onDeleteShare) return;
    if (window.confirm(`ต้องการลบ "${car.title}" ออกจากรายการรถที่แชร์ไปใช่หรือไม่?`)) {
      onDeleteShare(agent.code, car.id);
    }
  };

  return (
    <>
      <div className="page-title shared-cars-header">
        <div>
          <h1>รถที่แชร์ไป</h1>
          <p>
            ติดตามรายการรถที่คุณคัดลอกลิงก์แนะนำจากหน้ารายละเอียดรถ พร้อมยอดคลิกและยอดวิวจากลูกค้า
          </p>
        </div>
        {onGoHome && (
          <button type="button" className="button" onClick={onGoHome}>
            ดูหน้าประกาศเพื่อแชร์เพิ่ม
          </button>
        )}
      </div>

      {shares.length > 0 && (
        <div className="shared-summary-bar">
          <div className="shared-summary-pill">
            <span>รถที่แชร์ทั้งหมด</span>
            <strong>{formatNumber(shares.length)} คัน</strong>
          </div>
          <div className="shared-summary-pill">
            <span>คลิกจากลูกค้า</span>
            <strong>{formatNumber(totalClicks)} ครั้ง</strong>
          </div>
          <div className="shared-summary-pill">
            <span>ยอดวิวเข้าชมลิงก์</span>
            <strong>{formatNumber(totalViews)} ครั้ง</strong>
          </div>
        </div>
      )}

      {shares.length > 0 && (
        <div className="search-bar">
          <input
            type="text"
            placeholder="ค้นหายี่ห้อ รุ่น หรือปีรถที่แชร์..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      )}

      {sharedItems.length === 0 ? (
        <section className="panel shared-empty-state">
          <div className="shared-empty-icon">🚗</div>
          <h2>
            {shares.length === 0
              ? 'ยังไม่มีรายการรถที่แชร์ไป'
              : 'ไม่พบรถที่ตรงกับคำค้นหา'}
          </h2>
          <p>
            {shares.length === 0
              ? 'ไปที่หน้าประกาศรถ เปิดดูรายละเอียดรถที่ต้องการ แล้วกด "คัดลอกลิงก์แนะนำ" รายการจะถูกบันทึกมาแสดงที่นี่โดยอัตโนมัติ'
              : 'ลองเปลี่ยนคำค้นหาใหม่อีกครั้ง'}
          </p>
          {shares.length === 0 && onGoHome && (
            <button type="button" className="button" onClick={onGoHome}>
              ไปหน้าประกาศรถ
            </button>
          )}
        </section>
      ) : (
        <div className="agent-car-list">
          {sharedItems.map(({ share, car }) => {
            const comm = Math.round((Number(car.totalCommission || 0) * (car.agentPercent || 70)) / 100);
            const statusInfo = STATUS_LABELS[car.status] || STATUS_LABELS.active;

            return (
              <article key={share.id || `${share.agentCode}-${car.id}`} className="agent-car-row">
                <div className="shared-row-main">
                  <div className="car-head">
                    <h3>{car.title}</h3>
                    <span className="year-chip">ปี {car.year}</span>
                    <span className={`badge ${statusInfo.cls}`}>{statusInfo.text}</span>
                  </div>

                  <div className="shared-row-pricing">
                    <span>
                      ราคาขาย <strong>฿{formatNumber(car.price)}</strong>
                    </span>
                    <span className="divider">·</span>
                    <span>
                      ค่าคอมฯ ({car.agentPercent || 70}%){' '}
                      <strong className="green">฿{formatNumber(comm)}</strong>
                    </span>
                    <span className="divider">·</span>
                    <span className="shared-time">
                      แชร์ล่าสุด {formatDateTime(share.lastSharedAt)}
                    </span>
                  </div>
                </div>

                <div className="shared-row-stats">
                  <div className="stat-chip">
                    <span>คลิก</span>
                    <strong>{formatNumber(share.clickCount || 0)}</strong>
                  </div>
                  <div className="stat-chip">
                    <span>ยอดวิว</span>
                    <strong>{formatNumber(share.viewCount || 0)}</strong>
                  </div>
                </div>

                <div className="shared-row-actions">
                  <button
                    type="button"
                    className="button secondary small"
                    onClick={() => onPreview(car, agent.code)}
                  >
                    ดูหน้ารถ
                  </button>
                  <button
                    type="button"
                    className="button danger small"
                    onClick={() => handleDelete(car)}
                  >
                    ลบรายการ
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}

export default AgentCarList;
