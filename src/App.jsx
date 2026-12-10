import React, { useState, useEffect } from 'react';
import { getStorage, setStorage, KEYS } from './services/storage';
import { initialAgents, initialAdvertisers, initialCars, initialLeads } from './data/initialData';
import { DEFAULT_CAR_FEATURES } from './data/carFeatures';
import {
  dbFetchCars,
  dbFetchAgents,
  dbFetchAdvertisers,
  dbFetchLeads,
  dbFetchCarFeatures,
  dbFetchAgentShares,
  dbTrackAgentShareEvent,
  dbDeleteAgentShare,
  dbUpsertCar,
  dbUpsertAgent,
  dbUpsertAdvertiser,
  dbInsertLead,
  dbUpdateLead,
} from './services/db';
import Home from './pages/Home';
import AgentDashboard from './pages/AgentDashboard';
import AgentStorefront from './pages/AgentStorefront';
import AdvertiserDashboard from './pages/AdvertiserDashboard';
import AdminDashboard from './pages/AdminDashboard';
import CarDetailModal from './components/car/CarDetailModal';
import LoginForm from './components/auth/LoginForm';
import AgentRegisterForm from './components/auth/AgentRegisterForm';
import AdvertiserRegisterForm from './components/auth/AdvertiserRegisterForm';
import Toast from './components/common/Toast';
import './styles/index.css';

export function App() {
  const [view, setView] = useState('home');
  const [agents, setAgents] = useState(initialAgents);
  const [advertisers, setAdvertisers] = useState(initialAdvertisers);
  const [cars, setCars] = useState(initialCars);
  const [leads, setLeads] = useState(initialLeads);
  const [carFeatures, setCarFeatures] = useState(DEFAULT_CAR_FEATURES);
  const [agentShares, setAgentShares] = useState(() => getStorage(KEYS.AGENT_SHARES, []));

  const [currentAgent, setCurrentAgent] = useState(null);
  const [currentAdvertiser, setCurrentAdvertiser] = useState(null);
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [selectedCar, setSelectedCar] = useState(initialCars[0]);
  const [activeStorefrontAgent, setActiveStorefrontAgent] = useState(null);

  const [agentTab, setAgentTab] = useState('overview');
  const [adminTab, setAdminTab] = useState('overview');
  const [advertiserTab, setAdvertiserTab] = useState('overview');

  const [includeAdmin, setIncludeAdmin] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [attribution, setAttribution] = useState('PLATFORM');
  const [loadingDb, setLoadingDb] = useState(true);

  // Initial load from Supabase / localStorage and URL parameter check
  useEffect(() => {
    async function loadData() {
      try {
        const [loadedAgents, loadedAdvertisers, loadedCars, loadedLeads, loadedFeatures, loadedShares] = await Promise.all([
          dbFetchAgents(),
          dbFetchAdvertisers(),
          dbFetchCars(),
          dbFetchLeads(),
          dbFetchCarFeatures(),
          dbFetchAgentShares(),
        ]);

        if (loadedAgents?.length) setAgents(loadedAgents);
        if (loadedAdvertisers?.length) setAdvertisers(loadedAdvertisers);
        if (loadedCars?.length) setCars(loadedCars);
        if (loadedLeads?.length) setLeads(loadedLeads);
        if (loadedFeatures?.length) setCarFeatures(loadedFeatures);
        if (Array.isArray(loadedShares)) setAgentShares(loadedShares);

        const params = new URLSearchParams(window.location.search);
        const portal = params.get('portal');
        const portalKey = params.get('key');
        const expectedAdminKey = import.meta.env.VITE_ADMIN_PORTAL_KEY || 'ktk-cubrod-admin-2026';

        // ตรวจสอบการเข้าสู่ระบบแอดมินผ่านเว็บ kaitong (KTK ERP)
        if (portal === 'kaitong-admin' && portalKey === expectedAdminKey) {
          sessionStorage.setItem('cubrod-admin-session', 'active');
          window.history.replaceState({}, '', window.location.pathname);
          setIsAdminLoggedIn(true);
          setView('admin');
          setToastMsg('เข้าสู่ระบบแอดมินผ่านเว็บไข่ทองคำ (KTK) สำเร็จ');
          setTimeout(() => setToastMsg(''), 3200);
          setLoadingDb(false);
          return;
        }

        // คงสถานะแอดมินกรณีรีเฟรชหน้าเว็บระหว่างทำงาน (จนกว่าจะกดออกจากระบบ)
        if (! params.get('car') && !params.get('ref') && sessionStorage.getItem('cubrod-admin-session') === 'active') {
          setIsAdminLoggedIn(true);
          setView('admin');
          setLoadingDb(false);
          return;
        }

        const carId = params.get('car');
        const refCode = params.get('ref');
        const viewParam = params.get('view');

        const activeAgents = loadedAgents?.length ? loadedAgents : initialAgents;
        const activeCarsList = loadedCars?.length ? loadedCars : initialCars;

        // คงสถานะนายหน้ากรณีรีเฟรชหน้าเว็บ (จนกว่าจะกดออกจากระบบหรือปิดแท็บ)
        const savedAgentId = sessionStorage.getItem('cubrod-agent-session');
        let restoredAgent = null;
        if (savedAgentId) {
          restoredAgent = activeAgents.find((a) => a.id === savedAgentId) || null;
          if (restoredAgent) {
            setCurrentAgent(restoredAgent);
          } else {
            sessionStorage.removeItem('cubrod-agent-session');
          }
        }

        let canonicalRefCode = null;
        if (refCode) {
          const foundAgent = activeAgents.find(
            (a) => a.code === refCode || a.code.toLowerCase() === refCode.toLowerCase()
          );
          if (foundAgent) {
            canonicalRefCode = foundAgent.code;
            setActiveStorefrontAgent(foundAgent);
          } else {
            canonicalRefCode = refCode;
            setActiveStorefrontAgent(activeAgents[0]);
          }

          try {
            const firstTouch = JSON.parse(localStorage.getItem(KEYS.FIRST_TOUCH) || 'null');
            const isFresh = firstTouch && Date.now() - firstTouch.createdAt < 30 * 24 * 60 * 60 * 1000;

            if (!isFresh) {
              localStorage.setItem(
                KEYS.FIRST_TOUCH,
                JSON.stringify({ agentCode: canonicalRefCode, createdAt: Date.now() })
              );
              setAttribution(canonicalRefCode);
            } else {
              setAttribution(firstTouch.agentCode);
            }
          } catch {
            setAttribution(canonicalRefCode);
          }

          if (viewParam === 'storefront') {
            setView('storefront');
            setLoadingDb(false);
            return;
          }
        }

        if (carId) {
          const foundCar = activeCarsList.find((c) => c.id === carId);
          if (foundCar) {
            setSelectedCar(foundCar);
            // บันทึกยอดคลิกและยอดวิวเมื่อลูกค้าเปิดลิงก์แนะนำของนายหน้า (ไม่นับถ้านายหน้าเจ้าของลิงก์เปิดดูเอง)
            const isSelfAgent =
              restoredAgent &&
              canonicalRefCode &&
              restoredAgent.code.toLowerCase() === canonicalRefCode.toLowerCase();
            if (canonicalRefCode && !isSelfAgent) {
              const sessionKey = `cubrod-ref-click-${canonicalRefCode}-${foundCar.id}`;
              const alreadyClicked = sessionStorage.getItem(sessionKey) === '1';
              const eventType = alreadyClicked ? 'view' : 'click';
              if (!alreadyClicked) {
                sessionStorage.setItem(sessionKey, '1');
              }
              recordShareEvent(canonicalRefCode, foundCar.id, eventType);
            }
          }
          setView('customer');
        } else if (
          savedAgentId &&
          !refCode &&
          sessionStorage.getItem('cubrod-agent-last-view') === 'agent'
        ) {
          if (restoredAgent) {
            setView('agent');
          }
        }
      } catch (err) {
        console.error('Failed to load data:', err);
      } finally {
        setLoadingDb(false);
      }
    }

    loadData();
  }, []);

  // Save changes to localStorage for local caching
  useEffect(() => {
    setStorage(KEYS.AGENTS, agents);
  }, [agents]);

  useEffect(() => {
    setStorage(KEYS.ADVERTISERS, advertisers);
  }, [advertisers]);

  useEffect(() => {
    setStorage(KEYS.CARS, cars);
  }, [cars]);

  useEffect(() => {
    setStorage(KEYS.LEADS, leads);
  }, [leads]);

  useEffect(() => {
    setStorage(KEYS.AGENT_SHARES, agentShares);
  }, [agentShares]);

  const recordShareEvent = async (agentCode, carId, eventType) => {
    if (!agentCode || !carId || !eventType) return;
    const now = new Date().toISOString();

    setAgentShares((prev) => {
      const idx = prev.findIndex(
        (s) => s.agentCode?.toLowerCase() === agentCode.toLowerCase() && s.carId === carId
      );
      if (idx >= 0) {
        const existing = prev[idx];
        const updated = {
          ...existing,
          shareCount: eventType === 'share' ? (existing.shareCount || 0) + 1 : existing.shareCount || 0,
          clickCount: eventType === 'click' ? (existing.clickCount || 0) + 1 : existing.clickCount || 0,
          viewCount:
            eventType === 'click' || eventType === 'view'
              ? (existing.viewCount || 0) + 1
              : existing.viewCount || 0,
          lastSharedAt: eventType === 'share' ? now : existing.lastSharedAt || now,
          lastClickedAt:
            eventType === 'click' || eventType === 'view' ? now : existing.lastClickedAt || null,
        };
        const next = [...prev];
        next[idx] = updated;
        return next.sort((a, b) => new Date(b.lastSharedAt || 0) - new Date(a.lastSharedAt || 0));
      }

      const created = {
        id: `share-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        agentCode,
        carId,
        shareCount: 1,
        clickCount: eventType === 'click' ? 1 : 0,
        viewCount: eventType === 'click' || eventType === 'view' ? 1 : 0,
        lastSharedAt: now,
        lastClickedAt: eventType === 'click' || eventType === 'view' ? now : null,
        createdAt: now,
      };
      return [created, ...prev];
    });

    const synced = await dbTrackAgentShareEvent(agentCode, carId, eventType);
    if (synced) {
      setAgentShares((prev) => {
        const idx = prev.findIndex(
          (s) => s.agentCode?.toLowerCase() === synced.agentCode.toLowerCase() && s.carId === synced.carId
        );
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = synced;
          return next.sort((a, b) => new Date(b.lastSharedAt || 0) - new Date(a.lastSharedAt || 0));
        }
        return [synced, ...prev];
      });
    }
  };

  const handleDeleteAgentShare = async (agentCode, carId) => {
    if (!agentCode || !carId) return;
    setAgentShares((prev) =>
      prev.filter(
        (s) => !(s.agentCode?.toLowerCase() === agentCode.toLowerCase() && s.carId === carId)
      )
    );
    await dbDeleteAgentShare(agentCode, carId);
    showToast('ลบรายการรถที่แชร์เรียบร้อยแล้ว');
  };

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2800);
  };

  const handleGoHome = () => {
    if (currentAgent) {
      sessionStorage.setItem('cubrod-agent-last-view', 'public');
    }
    window.history.replaceState({}, '', window.location.pathname);
    setView('home');
  };

  const handleLogout = () => {
    sessionStorage.removeItem('cubrod-admin-session');
    sessionStorage.removeItem('cubrod-agent-session');
    sessionStorage.removeItem('cubrod-agent-last-view');
    setIsAdminLoggedIn(false);
    setCurrentAgent(null);
    setCurrentAdvertiser(null);
    window.history.replaceState({}, '', window.location.pathname);
    setView('home');
  };

  const handleBackToHome = () => {
    handleGoHome();
  };

  const approvedAgent = currentAgent && currentAgent.status === 'approved' ? currentAgent : null;

  const activeSession = isAdminLoggedIn
    ? { role: 'admin', label: 'แดชบอร์ดแอดมิน', name: 'CUBROD Admin', targetView: 'admin' }
    : currentAdvertiser
    ? { role: 'advertiser', label: 'แดชบอร์ดเต็นท์รถ', name: currentAdvertiser.storeName, targetView: 'advertiser' }
    : currentAgent
    ? { role: 'agent', label: 'แดชบอร์ดนายหน้า', name: currentAgent.name, targetView: 'agent' }
    : null;

  const handleReturnToDashboard = () => {
    if (activeSession) {
      if (activeSession.role === 'agent') {
        sessionStorage.setItem('cubrod-agent-last-view', 'agent');
      }
      setView(activeSession.targetView);
    }
  };

  const handleSelectCar = (car, refCode) => {
    setSelectedCar(car);
    if (refCode) {
      setAttribution(refCode);
    } else {
      try {
        const firstTouch = JSON.parse(localStorage.getItem(KEYS.FIRST_TOUCH) || 'null');
        const isFresh = firstTouch && Date.now() - firstTouch.createdAt < 30 * 24 * 60 * 60 * 1000;
        setAttribution(isFresh ? firstTouch.agentCode : 'PLATFORM');
      } catch {
        setAttribution('PLATFORM');
      }
    }

    const query = refCode ? `?ref=${refCode}&car=${car.id}` : `?car=${car.id}`;
    window.history.replaceState({}, '', query);
    setView('customer');
  };

  const handlePreviewStorefront = (agentCode, carId) => {
    const foundAgent = agents.find((a) => a.code === agentCode) || currentAgent || agents[0];
    setActiveStorefrontAgent(foundAgent);
    if (carId) {
      const foundCar = cars.find((c) => c.id === carId);
      if (foundCar) setSelectedCar(foundCar);
      setView('customer');
    } else {
      setView('storefront');
    }
  };

  // Handlers with database persistence
  const handleAgentRegister = async (newAgent) => {
    setAgents((prev) => [...prev, newAgent]);
    await dbUpsertAgent(newAgent);
    setView('login');
    showToast('สมัครสำเร็จ กรุณารอแอดมินอนุมัติบัญชี');
  };

  const handleAdvertiserRegister = async (newAdvertiser) => {
    setAdvertisers((prev) => [...prev, newAdvertiser]);
    await dbUpsertAdvertiser(newAdvertiser);
    setView('login');
    showToast('ส่งใบสมัครเต็นท์แล้ว กรุณารอแอดมินอนุมัติ');
  };

  const handleLeadSubmit = async (newLead) => {
    setLeads((prev) => [newLead, ...prev]);
    await dbInsertLead(newLead);
    showToast('ส่งข้อมูลแล้ว ทีม CUBROD จะติดต่อกลับ');
  };

  return (
    <main>
      {view === 'home' && (
        <Home
          cars={cars}
          onRegister={() => setView('register')}
          onAdvertiserRegister={() => setView('advertiser-register')}
          onLogin={() => {
            setIncludeAdmin(false);
            setView('login');
          }}
          onMobileLogin={() => {
            setIncludeAdmin(false);
            setView('login');
          }}
          onSelect={handleSelectCar}
          activeSession={activeSession}
          approvedAgent={approvedAgent}
          onReturnToDashboard={handleReturnToDashboard}
        />
      )}

      {view === 'storefront' && (
        <AgentStorefront
          agent={activeStorefrontAgent || agents[0]}
          cars={cars}
          onSelectCar={handleSelectCar}
          onBackHome={handleBackToHome}
          onLeadSubmitted={handleLeadSubmit}
          showToast={showToast}
        />
      )}

      {view === 'register' && (
        <AgentRegisterForm
          onBack={handleBackToHome}
          onNavigateToLogin={() => setView('login')}
          onComplete={handleAgentRegister}
        />
      )}

      {view === 'advertiser-register' && (
        <AdvertiserRegisterForm
          onBack={handleBackToHome}
          onNavigateToLogin={() => setView('login')}
          onComplete={handleAdvertiserRegister}
        />
      )}

      {view === 'login' && (
        <LoginForm
          agents={agents}
          advertisers={advertisers}
          includeAdmin={includeAdmin}
          onBack={handleBackToHome}
          onNavigateToRegister={() => setView('register')}
          onNavigateToAdvertiserRegister={() => setView('advertiser-register')}
          onAgent={(agent) => {
            sessionStorage.removeItem('cubrod-admin-session');
            sessionStorage.setItem('cubrod-agent-session', agent.id);
            sessionStorage.setItem('cubrod-agent-last-view', 'agent');
            setCurrentAgent(agent);
            setCurrentAdvertiser(null);
            setIsAdminLoggedIn(false);
            setView('agent');
          }}
          onAdmin={() => {
            sessionStorage.removeItem('cubrod-agent-session');
            sessionStorage.removeItem('cubrod-agent-last-view');
            setIsAdminLoggedIn(true);
            setCurrentAgent(null);
            setCurrentAdvertiser(null);
            setView('admin');
          }}
          onAdvertiser={(adv) => {
            sessionStorage.removeItem('cubrod-admin-session');
            sessionStorage.removeItem('cubrod-agent-session');
            sessionStorage.removeItem('cubrod-agent-last-view');
            setCurrentAdvertiser(adv);
            setCurrentAgent(null);
            setIsAdminLoggedIn(false);
            setView('advertiser');
          }}
        />
      )}

      {view === 'agent' && currentAgent && (
        <AgentDashboard
          agent={currentAgent}
          onUpdate={async (updated) => {
            setAgents((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
            setCurrentAgent(updated);
            if (activeStorefrontAgent?.id === updated.id) {
              setActiveStorefrontAgent(updated);
            }
            await dbUpsertAgent(updated);
          }}
          cars={cars}
          leads={leads}
          agentShares={agentShares}
          onDeleteAgentShare={handleDeleteAgentShare}
          tab={agentTab}
          setTab={setAgentTab}
          onGoHome={handleGoHome}
          onLogout={handleLogout}
          onPreview={handleSelectCar}
          onPreviewStorefront={handlePreviewStorefront}
          showToast={showToast}
        />
      )}

      {view === 'admin' && (
        <AdminDashboard
          agents={agents}
          setAgents={setAgents}
          advertisers={advertisers}
          setAdvertisers={setAdvertisers}
          cars={cars}
          setCars={setCars}
          leads={leads}
          setLeads={setLeads}
          carFeatures={carFeatures}
          setCarFeatures={setCarFeatures}
          tab={adminTab}
          setTab={setAdminTab}
          onGoHome={handleGoHome}
          onLogout={handleLogout}
          showToast={showToast}
        />
      )}

      {view === 'advertiser' && currentAdvertiser && (
        <AdvertiserDashboard
          advertiser={currentAdvertiser}
          onUpdate={async (updated) => {
            setAdvertisers((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
            setCurrentAdvertiser(updated);
            await dbUpsertAdvertiser(updated);
          }}
          cars={cars}
          setCars={setCars}
          carFeatures={carFeatures}
          tab={advertiserTab}
          setTab={setAdvertiserTab}
          onGoHome={handleGoHome}
          onLogout={handleLogout}
          showToast={showToast}
        />
      )}

      {view === 'customer' && (
        <CarDetailModal
          car={selectedCar}
          agents={agents}
          attribution={attribution}
          carFeatures={carFeatures}
          approvedAgent={approvedAgent}
          onRecordAgentShare={(agentCode, carId) => recordShareEvent(agentCode, carId, 'share')}
          showToast={showToast}
          onBack={handleBackToHome}
          onLead={handleLeadSubmit}
        />
      )}

      <Toast message={toastMsg} />
    </main>
  );
}

export default App;
