import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import NavBar from './components/NavBar';
import TopBar from './components/TopBar';
import PassCode from './pages/PassCode';

function App() {
  const [passOpen, setPassOpen] = useState(false);
  const { pathname } = useLocation();
  const isAdminRoute = pathname.startsWith('/admin');
  const isLoginRoute = pathname.startsWith('/login');

  const [adminTopState, setAdminTopState] = useState({
    votingOpen: false,
    votingState: 'paused',
    busy: false,
    onToggleVoting: null,
    onLogout: null,
  });

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-blue-50/40">
      <TopBar
        setPassOpen={setPassOpen}
        isAdminRoute={isAdminRoute}
        isLoginRoute={isLoginRoute}
        adminTopState={adminTopState}
      />

      <main className="mx-auto min-h-screen w-full max-w-7xl px-3 pt-22 pb-24 sm:px-6 sm:pt-25">
        <Outlet context={{ setPassOpen, setAdminTopState }} />
      </main>

      {!isAdminRoute && !isLoginRoute && <NavBar />}
      {passOpen && !isAdminRoute && !isLoginRoute && <PassCode setPassOpen={setPassOpen} />}
    </div>
  );
}

export default App;
