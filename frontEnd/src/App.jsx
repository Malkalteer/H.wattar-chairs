import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from './context/AuthContext';
import api from './api/axios';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import ChatAssistant from './components/chat/ChatAssistant';
import HomePage from './pages/HomePage';
import ProductsPage from './pages/ProductsPage';
import ProductDetailPage from './pages/ProductDetailPage';
import CartPage from './pages/CartPage';
import FavoritesPage from './pages/FavoritesPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import NotFoundPage from './pages/NotFoundPage';
import OrdersPage from './pages/OrdersPage';
import GalleryPage from './pages/GalleryPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import { defaultSiteContent, mergeSiteSettings } from './data/siteContent';
import { SiteProvider } from './context/SiteContext';
import IntroSplash from './components/ui/IntroSplash';
import { applyPalette } from './config/palette';

// لوحة التحكم تُحمَّل عند الحاجة فقط حتى لا يحمّلها زوار المتجر
const AdminPage = lazy(() => import('./pages/AdminPage'));
const CatalogPrintPage = lazy(() => import('./pages/CatalogPrintPage'));

export default function App() {
  const { user, resendVerification } = useAuth();
  // نبدأ باللوحة المحفوظة محليًا حتى لا تومض الألوان قبل وصول الإعدادات من الخادم
  const [siteSettings, setSiteSettings] = useState(() => ({
    ...defaultSiteContent,
    colorTheme: document.documentElement.dataset.palette || defaultSiteContent.colorTheme,
  }));
  const { pathname } = useLocation();
  // لوحة التحكم تعمل بواجهة مستقلة كاملة الشاشة (بدون شريط الموقع والفوتر)
  const isDashboard = pathname.startsWith('/admin') && user?.role === 'admin';
  const [showIntro, setShowIntro] = useState(() => !window.location.pathname.startsWith('/admin'));

  const handleResend = async () => {
    try {
      const data = await resendVerification();
      toast.success(data.message);
    } catch (error) {
      toast.error(error.response?.data?.message || 'تعذر إرسال الرابط.');
    }
  };

  useEffect(() => {
    const loadSite = async () => {
      try {
        const { data } = await api.get('/site');
        if (data.settings) setSiteSettings(mergeSiteSettings(data.settings));
      } catch (error) {
        console.error(error);
      }
    };

    loadSite();
  }, []);

  const applySettings = (settings) => setSiteSettings(mergeSiteSettings(settings));

  // لوحة الألوان التي اختارها المدير تنطبق على كل الزوار
  useEffect(() => {
    applyPalette(siteSettings.colorTheme);
  }, [siteSettings.colorTheme]);
  const dismissIntro = useCallback(() => setShowIntro(false), []);

  return (
    <SiteProvider value={{ siteSettings, applySettings }}>
    <div className="min-h-screen bg-stone-100 text-stone-900 transition-colors duration-300 dark:bg-stone-950 dark:text-stone-100">
      {showIntro && <IntroSplash siteSettings={siteSettings} onComplete={dismissIntro} />}
      {!isDashboard && <Navbar siteSettings={siteSettings} />}
      {!isDashboard && user && user.emailVerified === false && (
        <div className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">
          بريدك الإلكتروني غير مؤكد. أكّده لتتمكن من إرسال الطلبات والتعليقات.{' '}
          <button type="button" onClick={handleResend} className="font-bold underline">إعادة إرسال رابط التأكيد</button>
        </div>
      )}
      <main>
        <Routes>
          <Route path="/" element={<HomePage siteSettings={siteSettings} />} />
          <Route path="/products" element={<ProductsPage siteSettings={siteSettings} />} />
          <Route path="/products/:id" element={<ProductDetailPage siteSettings={siteSettings} />} />
          <Route path="/cart" element={<CartPage siteSettings={siteSettings} />} />
          <Route path="/favorites" element={<FavoritesPage />} />
          <Route path="/orders" element={<OrdersPage siteSettings={siteSettings} />} />
          <Route path="/gallery" element={<GalleryPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/admin" element={<Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-stone-500">جارٍ تحميل لوحة التحكم...</div>}><AdminPage onSettingsSaved={applySettings} /></Suspense>} />
          <Route path="/admin/catalog/print" element={<Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-stone-500">جارٍ تجهيز الكتالوج...</div>}><CatalogPrintPage /></Suspense>} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      {!isDashboard && <Footer siteSettings={siteSettings} />}
      {!isDashboard && <ChatAssistant />}
    </div>
    </SiteProvider>
  );
}
