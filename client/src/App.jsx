import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import ProtectedRoute from './auth/ProtectedRoute';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Customers from './pages/Customers';
import CustomerDetail from './pages/CustomerDetail';
import Offers from './pages/Offers';
import OfferDetail from './pages/OfferDetail';
import TicketDetail from './pages/TicketDetail';
import DataImport from './pages/DataImport';
import Users from './pages/Users';
import Notifications from './pages/Notifications';
import Placeholder from './pages/Placeholder';
import { ROLES } from './constants';
import Tickets from './pages/Tickets';
import InternalTickets from './pages/InternalTickets';
import InternalTicketDetail from './pages/InternalTicketDetail';
import Hosting from './pages/Hosting';
import Surveys from './pages/Surveys';
import Invoices from './pages/Invoices';
import Lifecycle from './pages/Lifecycle';

// Üst bardaki arama aynı sayfadayken de yeni sorguyla açılsın diye key olarak query string kullanılıyor.
function CustomersRoute() {
  const { search } = useLocation();
  const q = new URLSearchParams(search).get('q') || '';
  return <Customers key={search} initialQuery={q} />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/giris" element={<Login />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route index element={<Dashboard />} />
              <Route path="musteriler" element={<CustomersRoute />} />
              <Route path="musteriler/:id" element={<CustomerDetail />} />
              <Route path="biletler" element={<Tickets />} />
              <Route path="teklifler" element={<Offers />} />
              <Route path="teklifler/:id" element={<OfferDetail />} />
              <Route path="biletler/:id" element={<TicketDetail />} />

              <Route path="bildirimler" element={<Notifications />} />
              <Route path="sirket-ici-ticket" element={<InternalTickets />} />
              <Route path="sirket-ici-ticket/:id" element={<InternalTicketDetail />} />
              <Route path="hosting" element={<Hosting />} />
              <Route path="anketler" element={<Surveys />} />

              <Route element={<ProtectedRoute roles={[ROLES.SALES]} />}>
                <Route path="myd" element={<Lifecycle />} />
                <Route path="faturalar" element={<Invoices />} />
              </Route>

              <Route element={<ProtectedRoute roles={[ROLES.SUPPORT]} />}>
                <Route path="aktarim" element={<DataImport />} />
              </Route>
              <Route element={<ProtectedRoute roles={[ROLES.ADMIN]} />}>
                <Route path="kullanicilar" element={<Users />} />
              </Route>

              <Route path="*" element={<Placeholder />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
