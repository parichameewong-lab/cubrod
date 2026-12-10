import React, { useState, useEffect, useCallback } from 'react';
import { formatNumber, getCarImages, generateId } from '../../utils/formatters';
import {
  sendCustomerChatMessage,
  fetchCustomerDeviceConversation,
  getCustomerChatProfile,
} from '../../services/api';
import { getFeatureIcon } from '../../data/carFeatures';
import CarLoanCalculator from './CarLoanCalculator';

export function CarDetailModal({
  car,
  agents,
  attribution,
  approvedAgent,
  onRecordAgentShare,
  showToast,
  onBack,
  onLead,
}) {
  const savedProfile = getCustomerChatProfile();

  const [submitting, setSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState('chat'); // 'chat' or 'lead'
  const [copiedReferral, setCopiedReferral] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  // Image gallery slider & zoom state
  const [activeImgIndex, setActiveImgIndex] = useState(0);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);

  // Chat tab state
  const [chatName, setChatName] = useState(savedProfile.name || '');
  const [chatPhone, setChatPhone] = useState(savedProfile.phone || '');
  const [chatMsg, setChatMsg] = useState('');
  const [chatPrivacyAccepted, setChatPrivacyAccepted] = useState(true);
  const [customerConv, setCustomerConv] = useState(null);

  // Lead tab state
  const [leadName, setLeadName] = useState(savedProfile.name || '');
  const [leadPhone, setLeadPhone] = useState(savedProfile.phone || '');
  const [leadLine, setLeadLine] = useState('');
  const [leadContactTime, setLeadContactTime] = useState('13:00–16:00 น.');
  const [leadPrivacyAccepted, setLeadPrivacyAccepted] = useState(true);

  // Coupon form state
  const [showCouponForm, setShowCouponForm] = useState(false);
  const [couponName, setCouponName] = useState(savedProfile.name || '');
  const [couponPhone, setCouponPhone] = useState(savedProfile.phone || '');
  const [couponLine, setCouponLine] = useState('');
  const [couponAccepted, setCouponAccepted] = useState(true);
  const [couponSubmitted, setCouponSubmitted] = useState(false);

  const images = getCarImages(car);

  const loadExistingCustomerChat = useCallback(async () => {
    if (!car?.id) return;
    const conv = await fetchCustomerDeviceConversation(car.id);
    if (conv) {
      setCustomerConv(conv);
      if (conv.customerName && !chatName) setChatName(conv.customerName);
      if (conv.customerPhone && !chatPhone) setChatPhone(conv.customerPhone);
    } else {
      setCustomerConv(null);
    }
  }, [car?.id]);

  // Load chat once when opening the car page (Manual Refresh mode to save Supabase quota)
  useEffect(() => {
    loadExistingCustomerChat();
  }, [loadExistingCustomerChat]);

  // Keyboard navigation for zoom modal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!isZoomOpen) return;
      if (e.key === 'Escape') setIsZoomOpen(false);
      if (e.key === 'ArrowRight') handleNextImage();
      if (e.key === 'ArrowLeft') handlePrevImage();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isZoomOpen, images.length]);

  if (!car) return null;

  const agentObj = agents?.find((a) => a.code === attribution);

  const quickQuestions = [
    'รถยังอยู่ไหมครับ?',
    'ราคาต่อรองได้อีกไหมครับ?',
    'ขอรายละเอียดการจัดไฟแนนซ์ครับ',
    'นัดดูรถได้วันไหนครับ?',
  ];

  const handleQuickQuestionClick = (qText) => {
    setChatMsg(qText);
  };

  const handleApplyLoanPlan = (plan) => {
    setActiveTab('chat');
    setChatMsg(
      `สนใจจัดไฟแนนซ์รถ ${car.title}: เงินดาวน์ ฿${formatNumber(plan.downPayment)} (${plan.downPercent}%), ผ่อน ${plan.tenureMonths} งวด (ตกเดือนละ ฿${formatNumber(plan.monthlyPayment)} / ดอกเบี้ย ${plan.interestRate}%)`
    );
    const contactCol = document.querySelector('.customer-contact-column');
    if (contactCol) {
      contactCol.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleNextImage = () => {
    setActiveImgIndex((prev) => (prev + 1) % images.length);
    setZoomScale(1);
  };

  const handlePrevImage = () => {
    setActiveImgIndex((prev) => (prev - 1 + images.length) % images.length);
    setZoomScale(1);
  };

  const handleOpenZoom = () => {
    setZoomScale(1);
    setIsZoomOpen(true);
  };

  const handleZoomIn = (e) => {
    e?.stopPropagation();
    setZoomScale((prev) => Math.min(prev + 0.5, 3));
  };

  const handleZoomOut = (e) => {
    e?.stopPropagation();
    setZoomScale((prev) => Math.max(prev - 0.5, 1));
  };

  const handleLeadSubmit = (e) => {
    e.preventDefault();
    if (!leadPrivacyAccepted) {
      alert('กรุณายอมรับนโยบายความเป็นส่วนตัวก่อนส่งข้อมูล');
      return;
    }

    setSubmitting(true);

    const newLead = {
      id: `lead-${generateId()}`,
      carId: car.id,
      agentCode: attribution || 'PLATFORM',
      name: leadName.trim(),
      phone: leadPhone.trim(),
      line: leadLine.trim(),
      contactTime: leadContactTime,
      createdAt: new Date().toISOString(),
      leadStatus: 'ใหม่',
      saleStatus: 'สนใจรถ',
      payoutStatus: 'ยังไม่เกิดสิทธิ์',
    };

    onLead(newLead);
    setSubmitting(false);
  };

  const handleCouponSubmit = (e) => {
    e.preventDefault();
    if (!couponAccepted) {
      alert('กรุณายินยอมให้ทีมงานติดต่อกลับเพื่อยืนยันสิทธิ์ก่อนลงทะเบียน');
      return;
    }
    if (!couponName.trim() || !couponPhone.trim()) {
      alert('กรุณากรอกชื่อ-นามสกุล และเบอร์โทรศัพท์');
      return;
    }

    setSubmitting(true);

    const newLead = {
      id: `lead-${generateId()}`,
      carId: car.id,
      agentCode: attribution || 'PLATFORM',
      name: couponName.trim(),
      phone: couponPhone.trim(),
      line: couponLine.trim(),
      contactTime: 'ลงทะเบียนรับคูปองตรวจสภาพรถฟรี (มูลค่า 1,500 บาท)',
      createdAt: new Date().toISOString(),
      leadStatus: 'ใหม่',
      saleStatus: 'สนใจรถ',
      payoutStatus: 'ยังไม่เกิดสิทธิ์',
      type: 'COUPON_CLAIM',
    };

    onLead(newLead);
    setSubmitting(false);
    setCouponSubmitted(true);
  };

  const handleChatSend = async (e) => {
    e.preventDefault();
    if (!chatPrivacyAccepted) {
      alert('กรุณายอมรับนโยบายความเป็นส่วนตัวก่อนส่งข้อมูล');
      return;
    }
    if (!chatMsg.trim()) return;

    const isFirstMessageForCar = !customerConv;
    setSubmitting(true);
    try {
      const updatedConv = await sendCustomerChatMessage({
        carId: car.id,
        carTitle: car.title,
        agentCode: attribution || 'PLATFORM',
        customerName: chatName.trim() || 'ลูกค้า',
        customerPhone: chatPhone.trim(),
        message: chatMsg.trim(),
        sourceUrl: typeof window !== 'undefined' ? window.location.href : '',
        sourcePage: agentObj ? `ลิงก์แนะนำโดย ${agentObj.name} (${agentObj.code})` : 'หน้ารายละเอียดรถ',
      });

      setCustomerConv(updatedConv);
      setChatMsg('');

      // If this is the customer's first chat message and they provided a phone number,
      // also lock in the Affiliate Lead record automatically.
      if (isFirstMessageForCar && chatPhone.trim() && onLead) {
        onLead({
          id: `lead-${generateId()}`,
          carId: car.id,
          agentCode: attribution || 'PLATFORM',
          name: chatName.trim() || 'ลูกค้าจากแชต',
          phone: chatPhone.trim(),
          line: '',
          contactTime: `ทักแชตสอบถาม: ${updatedConv.lastMessage}`,
          createdAt: new Date().toISOString(),
          leadStatus: 'ใหม่',
          saleStatus: 'สนใจรถ',
          payoutStatus: 'ยังไม่เกิดสิทธิ์',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const currentImg = images[activeImgIndex] || images[0];

  const showAgentCommPanel =
    Boolean(approvedAgent) &&
    car?.affiliateEnabled !== false &&
    Number(car?.totalCommission) > 0;
  const agentCommissionAmount = showAgentCommPanel
    ? Math.round((Number(car.totalCommission) * (Number(car.agentPercent) || 70)) / 100)
    : 0;
  const shareBaseUrl = `${(
    import.meta.env.VITE_SUPABASE_URL || 'https://iyjeuxipzhdxczckkjiy.supabase.co'
  ).replace(/\/$/, '')}/functions/v1/share-car`;

  const agentReferralUrl =
    showAgentCommPanel && car?.id
      ? `${shareBaseUrl}?ref=${encodeURIComponent(approvedAgent.code)}&car=${encodeURIComponent(car.id)}`
      : '';

  const effectiveShareRef =
    approvedAgent?.code ||
    (attribution && attribution !== 'PLATFORM' ? attribution : '');
  const shareUrl = car?.id
    ? effectiveShareRef
      ? `${shareBaseUrl}?ref=${encodeURIComponent(effectiveShareRef)}&car=${encodeURIComponent(car.id)}`
      : `${shareBaseUrl}?car=${encodeURIComponent(car.id)}`
    : '';

  const copyTextToClipboard = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const tempInput = document.createElement('input');
      tempInput.value = text;
      document.body.appendChild(tempInput);
      tempInput.select();
      document.execCommand('copy');
      document.body.removeChild(tempInput);
    }
  };

  const trackApprovedAgentShare = () => {
    if (onRecordAgentShare && approvedAgent?.code && car?.id) {
      onRecordAgentShare(approvedAgent.code, car.id);
    }
  };

  const handleCopyAgentReferral = async () => {
    if (!agentReferralUrl) return;
    await copyTextToClipboard(agentReferralUrl);
    setCopiedReferral(true);
    trackApprovedAgentShare();
    if (showToast) {
      showToast('คัดลอกลิงก์แนะนำและบันทึกในรายการ "รถที่แชร์ไป" แล้ว');
    }
    setTimeout(() => setCopiedReferral(false), 2500);
  };

  const handleCopyShareLink = async () => {
    if (!shareUrl) return;
    await copyTextToClipboard(shareUrl);
    setCopiedShare(true);
    trackApprovedAgentShare();
    if (showToast) {
      showToast(
        approvedAgent?.code
          ? 'คัดลอกลิงก์แนะนำและบันทึกในรายการ "รถที่แชร์ไป" แล้ว'
          : 'คัดลอกลิงก์รถคันนี้เรียบร้อยแล้ว'
      );
    }
    setTimeout(() => setCopiedShare(false), 2500);
  };

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const shareHeadline = `${car.title} ปี ${car.year} | CUBROD`;
  const shareSummaryText = `🚗 ${car.title} ปี ${car.year} ราคา ฿${formatNumber(car.price)}${
    car.monthlyPayment ? ` (ผ่อนเริ่มต้น ฿${formatNumber(car.monthlyPayment)}/เดือน)` : ''
  }`;

  const handleNativeShare = async () => {
    if (!shareUrl || !canNativeShare) return;
    try {
      await navigator.share({
        title: shareHeadline,
        text: shareSummaryText,
        url: shareUrl,
      });
      trackApprovedAgentShare();
    } catch (err) {
      if (err?.name !== 'AbortError') {
        await handleCopyShareLink();
      }
    }
  };

  const handleSocialShare = (platform) => {
    if (!shareUrl) return;
    trackApprovedAgentShare();
    const targetUrl =
      platform === 'line'
        ? `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareSummaryText)}`
        : `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="customer-page">
      <div className="container">
        <div className="detail-top-bar">
          <button type="button" className="detail-back-btn" onClick={onBack}>
            <span className="arrow">←</span> กลับหน้าหลัก
          </button>

          <div className="detail-share-bar" aria-label="แชร์ประกาศรถคันนี้">
            <span className="detail-share-label">แชร์</span>
            <button
              type="button"
              className="detail-share-icon-btn share-line"
              onClick={() => handleSocialShare('line')}
              title="แชร์ไปยัง LINE"
              aria-label="แชร์ไปยัง LINE"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
                <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63.346 0 .628.285.628.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314" />
              </svg>
            </button>
            <button
              type="button"
              className="detail-share-icon-btn share-fb"
              onClick={() => handleSocialShare('facebook')}
              title="แชร์ไปยัง Facebook"
              aria-label="แชร์ไปยัง Facebook"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
                <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.971H15.83c-1.491 0-1.956.93-1.956 1.886v2.267h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z" />
              </svg>
            </button>
            <button
              type="button"
              className={`detail-share-icon-btn share-copy${copiedShare ? ' copied' : ''}`}
              onClick={handleCopyShareLink}
              title={copiedShare ? 'คัดลอกลิงก์แล้ว' : 'คัดลอกลิงก์'}
              aria-label="คัดลอกลิงก์"
            >
              {copiedShare ? (
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                </svg>
              )}
            </button>
            {canNativeShare && (
              <button
                type="button"
                className="detail-share-icon-btn share-native"
                onClick={handleNativeShare}
                title="แชร์ไปยังแอปอื่นๆ"
                aria-label="แชร์ไปยังแอปอื่นๆ"
              >
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="18" cy="5" r="3" />
                  <circle cx="6" cy="12" r="3" />
                  <circle cx="18" cy="19" r="3" />
                  <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                  <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                </svg>
              </button>
            )}
          </div>
        </div>

        <div className="detail-grid">
          {/* Left Column - Car Presentation & Info */}
          <div className="detail-left-column">
            {/* CAROUSEL SLIDER GALLERY */}
            <div className="detail-gallery-slider">
              <div className="slider-main-photo" style={{ background: car.tone }}>
                <div className="hero-selected-badge">CUBROD SELECTED CAR</div>
                
                {/* Image Counter & Zoom Indicator */}
                <div className="slider-top-controls">
                  <span className="slider-counter-chip">
                    📷 {activeImgIndex + 1} / {images.length}
                  </span>
                  <button
                    type="button"
                    className="slider-zoom-trigger"
                    onClick={handleOpenZoom}
                    title="คลิกเพื่อขยายดูรูปขนาดใหญ่"
                  >
                    🔍 กดขยายรูปภาพ
                  </button>
                </div>

                {/* Subtle CUBROD Watermark Overlay */}
                <div className="cubrod-watermark-overlay clubrod-watermark-overlay">
                  <span className="watermark-text">CUBROD</span>
                </div>

                {/* Main Slide Image */}
                {currentImg ? (
                  <img
                    src={currentImg}
                    alt={`${car.title} รูปที่ ${activeImgIndex + 1}`}
                    onClick={handleOpenZoom}
                    className="slide-image-cursor"
                  />
                ) : (
                  <div className="photo-placeholder">{car.brand?.toUpperCase()}</div>
                )}

                {/* Prev / Next Slider Arrows */}
                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      className="slider-arrow slider-arrow-left"
                      onClick={handlePrevImage}
                      aria-label="รูปก่อนหน้า"
                    >
                      ❮
                    </button>
                    <button
                      type="button"
                      className="slider-arrow slider-arrow-right"
                      onClick={handleNextImage}
                      aria-label="รูปถัดไป"
                    >
                      ❯
                    </button>
                  </>
                )}
              </div>

              {/* Thumbnails Row */}
              {images.length > 1 && (
                <div className="slider-thumbnails-row">
                  {images.map((imgUrl, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className={`thumbnail-item ${idx === activeImgIndex ? 'active' : ''}`}
                      onClick={() => setActiveImgIndex(idx)}
                    >
                      <img src={imgUrl} alt={`รูปเล็ก ${idx + 1}`} />
                      <div className="thumbnail-watermark">CUBROD</div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Car Header Card */}
            <div className="car-header-card">
              <div className="car-header-left">
                <span className="brand-sublabel">รถคัดสภาพจาก CUBROD</span>
                <h1 className="car-main-title">{car.title}</h1>
                <p className="car-specs-subtitle">
                  {car.year} · เกียร์{car.transmission || 'อัตโนมัติ'} · รถพร้อมใช้งาน
                </p>
              </div>
              <div className="car-header-right">
                <div className="car-main-price">฿{formatNumber(car.price)}</div>
                {car.monthlyPayment && (
                  <div className="car-monthly-price">
                    ผ่อนเริ่มต้น ฿{formatNumber(car.monthlyPayment)}/เดือน
                  </div>
                )}
              </div>
            </div>

            {/* Agent-Only Commission & Referral Link Card */}
            {showAgentCommPanel && (
              <div className="agent-detail-comm-card">
                <div className="agent-detail-comm-top">
                  <div className="agent-detail-comm-amount-row">
                    <span className="agent-detail-comm-label">ค่าคอมฯ ของคุณ</span>
                    <strong className="agent-detail-comm-value">
                      ฿{formatNumber(agentCommissionAmount)}
                    </strong>
                  </div>
                  <button
                    type="button"
                    className={`agent-copy-link-btn${copiedReferral ? ' copied' : ''}`}
                    onClick={handleCopyAgentReferral}
                  >
                    {copiedReferral ? '✓ คัดลอกลิงก์แล้ว' : '📋 คัดลอกลิงก์แนะนำ'}
                  </button>
                </div>
              </div>
            )}

            <div className="car-desc-card">
              <span className="desc-sublabel">รายละเอียดรถเบื้องต้น</span>
              <p className="desc-text">
                {car.description || 'อีโคคาร์ประหยัดน้ำมัน ห้องโดยสารกว้าง คล่องตัว เหมาะกับการใช้งานในเมือง'}
              </p>
            </div>

            {/* Car Features & Options Card (Clean & Mobile-Friendly) */}
            <div className="car-features-card">
              <div className="car-features-header">
                <div className="features-title-group">
                  <span className="desc-sublabel">คุณสมบัติและออฟชั่นเด่น</span>
                  <h3 className="features-card-title">คุณสมบัติ / ออฟชั่นของคันนี้</h3>
                </div>
                {Array.isArray(car.features) && car.features.length > 0 && (
                  <span className="features-total-chip">
                    {car.features.length} รายการ
                  </span>
                )}
              </div>

              {Array.isArray(car.features) && car.features.length > 0 ? (
                <div className="car-features-grid">
                  {car.features.map((feat, idx) => (
                    <div key={idx} className="car-feature-pill">
                      <span className="feature-pill-icon">{getFeatureIcon(feat)}</span>
                      <span className="feature-pill-name">{feat}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="car-features-empty">
                  <span className="empty-icon">🚗</span>
                  <div>
                    <strong>อุปกรณ์มาตรฐานครบครันตามรุ่น</strong>
                    <small>พร้อมการตรวจสภาพอย่างละเอียดโดยผู้เชี่ยวชาญ</small>
                  </div>
                </div>
              )}
            </div>

            <div className="trust-chips-row">
              <span className="trust-chip">✓ ตรวจสอบข้อมูลรถ</span>
              <span className="trust-chip">✓ ทีมงานช่วยประสาน</span>
              <span className="trust-chip">✓ ดูรถก่อนตัดสินใจ</span>
            </div>

            <div className="bottom-cards-row">
              <div className="doc-card">
                <span className="doc-card-sublabel">รายงานตรวจสภาพ</span>
                <div className="doc-status-box">
                  <span className="pdf-tag">PDF</span>
                  {car.inspectionReportUrl ? (
                    <a href={car.inspectionReportUrl} target="_blank" rel="noreferrer" className="doc-link">
                      ดูรายงานการตรวจสภาพ (PDF) →
                    </a>
                  ) : (
                    <span className="doc-none-text">ยังไม่มีรายงานตรวจสภาพ</span>
                  )}
                </div>
              </div>

              <div className={`coupon-card ${showCouponForm ? 'expanded' : ''}`}>
                <div className="coupon-top-content">
                  <div className="coupon-icon-box">✓</div>
                  <div className="coupon-text-group">
                    <span className="coupon-sublabel">โปรโมชั่น</span>
                    <h3 className="coupon-title">คูปองตรวจสภาพรถฟรี</h3>
                    <p className="coupon-desc">
                      มูลค่า <strong className="orange-text">1,500 บาท</strong> · เมื่อซื้อรถสำเร็จ รับเงินสดตามมูลค่าคูปอง
                    </p>
                  </div>
                  {showCouponForm ? (
                    <button
                      type="button"
                      className="coupon-toggle-btn close-btn"
                      onClick={() => setShowCouponForm(false)}
                    >
                      ปิดแบบฟอร์ม
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="coupon-cta-btn"
                      onClick={() => setShowCouponForm(true)}
                    >
                      ขอรับสิทธิ์
                    </button>
                  )}
                </div>

                {showCouponForm && (
                  <>
                    <div className="coupon-dashed-divider" />

                    {couponSubmitted ? (
                      <div className="coupon-success-box">
                        <div className="success-icon">✓</div>
                        <h4>ลงทะเบียนรับคูปองเรียบร้อยแล้ว</h4>
                        <p>ทีมงาน CUBROD จะติดต่อกลับที่เบอร์ {couponPhone} เพื่อยืนยันสิทธิ์และรายละเอียด</p>
                        <button
                          type="button"
                          className="coupon-reset-btn"
                          onClick={() => {
                            setCouponSubmitted(false);
                            setShowCouponForm(false);
                          }}
                        >
                          ตกลง
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleCouponSubmit} className="coupon-form-body">
                        <div className="coupon-fields-grid">
                          <label className="coupon-field">
                            <span className="field-label-bold">ชื่อ–นามสกุล</span>
                            <input
                              type="text"
                              required
                              placeholder="ชื่อผู้ขอรับสิทธิ์"
                              value={couponName}
                              onChange={(e) => setCouponName(e.target.value)}
                            />
                          </label>
                          <label className="coupon-field">
                            <span className="field-label-bold">เบอร์โทรศัพท์</span>
                            <input
                              type="tel"
                              required
                              placeholder="08X-XXX-XXXX"
                              value={couponPhone}
                              onChange={(e) => setCouponPhone(e.target.value)}
                            />
                          </label>
                          <label className="coupon-field">
                            <span className="field-label-bold">LINE ID</span>
                            <input
                              type="text"
                              placeholder="เช่น line_id (ถ้ามี)"
                              value={couponLine}
                              onChange={(e) => setCouponLine(e.target.value)}
                            />
                          </label>
                        </div>
                        <div className="coupon-check-row">
                          <label className="checkbox-custom-label">
                            <input
                              type="checkbox"
                              checked={couponAccepted}
                              onChange={(e) => setCouponAccepted(e.target.checked)}
                            />
                            <span>ยินยอมให้ทีมงานติดต่อกลับเพื่อยืนยันสิทธิ์ก่อนซื้อขาย</span>
                          </label>
                          <button
                            type="submit"
                            className="coupon-submit-btn"
                            disabled={submitting}
                          >
                            {submitting ? 'กำลังส่ง...' : 'ยืนยันลงทะเบียน →'}
                          </button>
                        </div>
                      </form>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Minimal Car Loan Installment Calculator (ล่างสุด) */}
            <CarLoanCalculator car={car} onApplyPlan={handleApplyLoanPlan} />
          </div>

          {/* Right Column - Contact Form Box */}
          <div className="customer-contact-column">
            <div className="lead-card">
              <div className="lead-tabs-row">
                <button
                  type="button"
                  className={`tab-toggle ${activeTab === 'chat' ? 'active' : ''}`}
                  onClick={() => setActiveTab('chat')}
                >
                  <span className="tab-icon">💬</span> แชทกับทีมงาน
                </button>
                <button
                  type="button"
                  className={`tab-toggle ${activeTab === 'lead' ? 'active' : ''}`}
                  onClick={() => setActiveTab('lead')}
                >
                  <span className="tab-icon">📞</span> ให้ติดต่อกลับ
                </button>
              </div>

              {activeTab === 'chat' && (
                <div className="chat-tab-content">
                  <span className="lead-eyebrow">⚡ (แชทสดกับทีมงาน)</span>
                  <h2 className="lead-title">
                    แชทกับทีม <strong>CUBROD</strong>
                  </h2>
                  <p className="lead-sub">
                    แชทสด <strong>{car.title}</strong>สามารถกลับมาเปิดดูคำตอบจากแอดมินได้ตลอดเวลา
                  </p>

                  {/* DISPLAY CHAT HISTORY IF CUSTOMER ALREADY HAS MESSAGES */}
                  {customerConv && Array.isArray(customerConv.messages) && customerConv.messages.length > 0 && (
                    <div
                      style={{
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: '12px',
                        padding: '12px',
                        marginBottom: '14px',
                        maxHeight: '260px',
                        overflowY: 'auto',
                        display: 'grid',
                        gap: '8px',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: '12px',
                          color: '#64748b',
                          paddingBottom: '6px',
                          borderBottom: '1px dashed #cbd5e1',
                        }}
                      >
                        <span>💬 ประวัติการพูดคุยของคุณ</span>
                        <button
                          type="button"
                          onClick={loadExistingCustomerChat}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#2563eb',
                            cursor: 'pointer',
                            fontSize: '12px',
                            fontWeight: 600,
                          }}
                        >
                          🔄 เช็คข้อความใหม่
                        </button>
                      </div>

                      {customerConv.messages.map((m, idx) => {
                        const isCustomer = m.sender !== 'admin';
                        return (
                          <div
                            key={m.id || idx}
                            style={{
                              justifySelf: isCustomer ? 'end' : 'start',
                              maxWidth: '88%',
                              padding: '8px 12px',
                              borderRadius: '12px',
                              background: isCustomer ? '#ea580c' : '#ffffff',
                              color: isCustomer ? '#ffffff' : '#0f172a',
                              border: isCustomer ? 'none' : '1px solid #cbd5e1',
                              fontSize: '13.5px',
                              lineHeight: 1.45,
                            }}
                          >
                            <div
                              style={{
                                fontSize: '11px',
                                fontWeight: 700,
                                opacity: 0.85,
                                marginBottom: '2px',
                              }}
                            >
                              {isCustomer ? 'คุณ' : '👑 แอดมิน CUBROD'}
                            </div>
                            <div>{m.text}</div>
                            <div
                              style={{
                                fontSize: '10px',
                                opacity: 0.75,
                                marginTop: '3px',
                                textAlign: 'right',
                              }}
                            >
                              {m.time || 'เมื่อสักครู่'}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <form onSubmit={handleChatSend} className="customer-form">
                    {!customerConv && (
                      <>
                        <label className="form-label-group">
                          <span className="field-label">ชื่อของคุณ</span>
                          <input
                            type="text"
                            required
                            placeholder="ชื่อสำหรับสนทนา"
                            value={chatName}
                            onChange={(e) => setChatName(e.target.value)}
                          />
                        </label>
                        <label className="form-label-group">
                          <span className="field-label">เบอร์โทรศัพท์ (สำหรับเชื่อมต่อประวัติแชต)</span>
                          <input
                            type="tel"
                            required
                            placeholder="08X-XXX-XXXX"
                            value={chatPhone}
                            onChange={(e) => setChatPhone(e.target.value)}
                          />
                        </label>
                      </>
                    )}

                    <div className="quick-questions-label">เลือกคำถามด่วน</div>
                    <div className="quick-questions-chips">
                      {quickQuestions.map((q, idx) => (
                        <button
                          key={idx}
                          type="button"
                          className={`chip-btn ${chatMsg === q ? 'selected' : ''}`}
                          onClick={() => handleQuickQuestionClick(q)}
                        >
                          {q}
                        </button>
                      ))}
                    </div>

                    <label className="form-label-group">
                      <span className="field-label">
                        {customerConv ? 'พิมพ์ข้อความเพิ่มเติม' : 'คำถามของคุณ'}
                      </span>
                      <textarea
                        rows={2}
                        required
                        placeholder={`เช่น ${car.title} ยังอยู่ไหมครับ?`}
                        value={chatMsg}
                        onChange={(e) => setChatMsg(e.target.value)}
                      />
                    </label>

                    {!customerConv && (
                      <label className="check-privacy">
                        <input
                          type="checkbox"
                          checked={chatPrivacyAccepted}
                          onChange={(e) => setChatPrivacyAccepted(e.target.checked)}
                        />
                        <span>ยอมรับนโยบายความเป็นส่วนตัว</span>
                      </label>
                    )}

                    <button
                      type="submit"
                      className="btn-submit-lead"
                      disabled={submitting}
                    >
                      {submitting
                        ? 'กำลังส่งข้อความ...'
                        : customerConv
                        ? 'ส่งข้อความเพิ่ม →'
                        : 'เริ่มแชทกับทีมงาน →'}
                    </button>
                  </form>
                </div>
              )}

              {activeTab === 'lead' && (
                <div className="lead-tab-content">
                  <span className="lead-eyebrow">⚡ สนใจรถคันนี้?</span>
                  <h2 className="lead-title">ให้ทีมงานติดต่อกลับ</h2>
                  <p className="lead-sub">
                    กรอกข้อมูลสั้น ๆ ทีม CUBROD จะช่วยประสานและตอบคำถามให้คุณ
                  </p>

                  <form onSubmit={handleLeadSubmit} className="customer-form">
                    <label className="form-label-group">
                      <span className="field-label">
                        ชื่อ <span className="req-star">*</span>
                      </span>
                      <input
                        type="text"
                        required
                        placeholder="ชื่อสำหรับติดต่อ"
                        value={leadName}
                        onChange={(e) => setLeadName(e.target.value)}
                      />
                    </label>
                    <label className="form-label-group">
                      <span className="field-label">
                        เบอร์โทรศัพท์ <span className="req-star">*</span>
                      </span>
                      <input
                        type="tel"
                        required
                        placeholder="08X-XXX-XXXX"
                        value={leadPhone}
                        onChange={(e) => setLeadPhone(e.target.value)}
                      />
                    </label>
                    <label className="form-label-group">
                      <span className="field-label">
                        LINE ID <span className="optional-text">(ไม่บังคับ)</span>
                      </span>
                      <input
                        type="text"
                        placeholder="LINE ID"
                        value={leadLine}
                        onChange={(e) => setLeadLine(e.target.value)}
                      />
                    </label>
                    <label className="form-label-group">
                      <span className="field-label">เวลาที่สะดวกให้ติดต่อ</span>
                      <div className="select-wrapper">
                        <select
                          value={leadContactTime}
                          onChange={(e) => setLeadContactTime(e.target.value)}
                        >
                          <option>09:00–12:00 น.</option>
                          <option>13:00–16:00 น.</option>
                          <option>16:00–19:00 น.</option>
                          <option>สะดวกตลอดวัน</option>
                        </select>
                        <span className="select-arrow">▼</span>
                      </div>
                    </label>

                    <label className="check-privacy">
                      <input
                        type="checkbox"
                        checked={leadPrivacyAccepted}
                        onChange={(e) => setLeadPrivacyAccepted(e.target.checked)}
                      />
                      <span>ยอมรับนโยบายความเป็นส่วนตัว</span>
                    </label>

                    <button
                      type="submit"
                      className="btn-submit-lead"
                      disabled={submitting}
                    >
                      {submitting ? 'กำลังส่ง...' : 'ขอให้ติดต่อกลับ →'}
                    </button>
                  </form>
                </div>
              )}

              <div className="lead-footer-attribution">
                <span className="shield-icon">🛡️</span> คุ้มครองสิทธิ์และบริการโดย <strong>CUBROD Official</strong>
              </div>
            </div>

            {/* Direct Contact Options */}
            <div className="direct-contact-card">
              <div className="direct-contact-actions">
                <a href="tel:0823456789" className="phone-contact">
                  <span className="icon-circle">📞</span>
                  <div>
                    <small>โทรสอบถาม</small>
                    <strong>082-345-6789</strong>
                  </div>
                </a>
                <a href="https://line.me" target="_blank" rel="noreferrer" className="line-contact">
                  <span className="icon-circle line">💬</span>
                  <div>
                    <small>สอบถามทาง LINE</small>
                    <strong>@cubrod</strong>
                  </div>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FULLSCREEN LIGHTBOX ZOOM MODAL */}
      {isZoomOpen && (
        <div className="lightbox-zoom-modal" onClick={() => setIsZoomOpen(false)}>
          <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
            {/* Top Toolbar */}
            <div className="lightbox-toolbar">
              <div className="lightbox-title-info">
                <strong>{car.title}</strong>
                <span>รูปที่ {activeImgIndex + 1} จาก {images.length}</span>
              </div>
              <div className="lightbox-actions">
                <button type="button" onClick={handleZoomIn} title="ขยายรูป">
                  🔍+
                </button>
                <button type="button" onClick={handleZoomOut} title="ย่อรูป">
                  🔍-
                </button>
                <button type="button" onClick={() => setZoomScale(1)} title="ขนาดปกติ">
                  ⛶
                </button>
                <button
                  type="button"
                  className="lightbox-close-btn"
                  onClick={() => setIsZoomOpen(false)}
                  title="ปิดหน้าต่าง (Esc)"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Main Zoom Stage */}
            <div className="lightbox-image-stage">
              <div className="lightbox-watermark-overlay">
                <span>CUBROD</span>
              </div>
              <img
                src={currentImg}
                alt={`${car.title} ขยายรูปขนาดใหญ่`}
                style={{ transform: `scale(${zoomScale})` }}
              />
            </div>

            {/* Navigation Arrows */}
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  className="lightbox-arrow lightbox-arrow-left"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePrevImage();
                  }}
                  title="รูปก่อนหน้า (<-)"
                >
                  ❮
                </button>
                <button
                  type="button"
                  className="lightbox-arrow lightbox-arrow-right"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNextImage();
                  }}
                  title="รูปถัดไป (->)"
                >
                  ❯
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default CarDetailModal;
