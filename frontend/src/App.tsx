import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { LoadingBlock } from './components/UI';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Accounts from './pages/Accounts';
import AccountDetail from './pages/AccountDetail';
import Transactions from './pages/Transactions';
import Transfers from './pages/Transfers';
import Payees from './pages/Payees';
import Support from './pages/Support';
import TicketDetail from './pages/TicketDetail';
import Profile from './pages/Profile';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminUsers from './pages/admin/AdminUsers';
import AdminTransfers from './pages/admin/AdminTransfers';
import AdminTickets from './pages/admin/AdminTickets';
import AdminTicketDetail from './pages/admin/AdminTicketDetail';
import AdminKyc from './pages/admin/AdminKyc';

function Protected({ children, adminOnly = false }: { children: JSX.Element; adminOnly?: boolean }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingBlock label="Verifying session…" />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (adminOnly && user.role !== 'admin') {
    return <Navigate to="/dashboard" replace />;
  }
  return <Layout>{children}</Layout>;
}

function PublicOnly({ children }: { children: JSX.Element }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingBlock label="Loading…" />
      </div>
    );
  }
  if (user) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />;
  }
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route
        path="/login"
        element={
          <PublicOnly>
            <Login />
          </PublicOnly>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnly>
            <Register />
          </PublicOnly>
        }
      />

      <Route
        path="/dashboard"
        element={
          <Protected>
            <Dashboard />
          </Protected>
        }
      />
      <Route
        path="/accounts"
        element={
          <Protected>
            <Accounts />
          </Protected>
        }
      />
      <Route
        path="/accounts/:id"
        element={
          <Protected>
            <AccountDetail />
          </Protected>
        }
      />
      <Route
        path="/transactions"
        element={
          <Protected>
            <Transactions />
          </Protected>
        }
      />
      <Route
        path="/transfers"
        element={
          <Protected>
            <Transfers />
          </Protected>
        }
      />
      <Route
        path="/payees"
        element={
          <Protected>
            <Payees />
          </Protected>
        }
      />
      <Route
        path="/support"
        element={
          <Protected>
            <Support />
          </Protected>
        }
      />
      <Route
        path="/support/:id"
        element={
          <Protected>
            <TicketDetail />
          </Protected>
        }
      />
      <Route
        path="/profile"
        element={
          <Protected>
            <Profile />
          </Protected>
        }
      />

      <Route
        path="/admin"
        element={
          <Protected adminOnly>
            <AdminDashboard />
          </Protected>
        }
      />
      <Route
        path="/admin/users"
        element={
          <Protected adminOnly>
            <AdminUsers />
          </Protected>
        }
      />
      <Route
        path="/admin/transfers"
        element={
          <Protected adminOnly>
            <AdminTransfers />
          </Protected>
        }
      />
      <Route
        path="/admin/tickets"
        element={
          <Protected adminOnly>
            <AdminTickets />
          </Protected>
        }
      />
      <Route
        path="/admin/tickets/:id"
        element={
          <Protected adminOnly>
            <AdminTicketDetail />
          </Protected>
        }
      />
      <Route
        path="/admin/kyc"
        element={
          <Protected adminOnly>
            <AdminKyc />
          </Protected>
        }
      />

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
