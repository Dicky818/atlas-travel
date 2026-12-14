import { useEffect } from 'react';
import { useAuthStore } from './store/useAuthStore';
import { useTripStore } from './store/useTripStore';
import { useUiStore } from './store/useUiStore';
import { AuthGate } from './features/auth/AuthGate';
import { TopBar } from './features/shell/TopBar';
import { ExploreView } from './features/planner/ExploreView';
import { WalletView } from './features/wallet/WalletView';
import { LedgerView } from './features/ledger/LedgerView';
import { PrepView } from './features/prep/PrepView';

export function App() {
  const { session } = useAuthStore();
  const { initialize } = useTripStore();
  const { activeTab } = useUiStore();

  useEffect(() => {
    if (session) {
      initialize(session);
    }
  }, [session, initialize]);

  if (!session) {
    return <AuthGate />;
  }

  return (
    <div className="app-shell">
      <TopBar />
      <main className="workspace-main">
        {activeTab === 'explore' && <ExploreView />}
        {activeTab === 'wallet' && <WalletView />}
        {activeTab === 'ledger' && <LedgerView />}
        {activeTab === 'prep' && <PrepView />}
      </main>
    </div>
  );
}

export default App;
