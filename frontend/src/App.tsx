import { Bell, ClipboardList, HandCoins, Tags } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, setActiveUserId } from './api/client';
import { AddFiadoModal } from './components/AddFiadoModal';
import { AddShortageModal } from './components/AddShortageModal';
import { BatchAdjustModal } from './components/BatchAdjustModal';
import { CatalogView } from './components/CatalogView';
import { CategoryFormModal } from './components/CategoryFormModal';
import { FiadosView } from './components/FiadosView';
import { Header } from './components/Header';
import { NotificationsView } from './components/NotificationsView';
import { PriceAlertToast } from './components/PriceAlertToast';
import { ProductFormModal } from './components/ProductFormModal';
import { ShortagesView } from './components/ShortagesView';
import { UpdatePriceModal } from './components/UpdatePriceModal';
import { WhatsAppModal } from './components/WhatsAppModal';
import type {
  Category,
  Fiado,
  FiadoEstado,
  Product,
  Shortage,
  ShortageStatus,
  StoreNotification,
  User,
} from './types';

type ActiveTab = 'shortages' | 'catalog' | 'fiados' | 'alerts';

export function App() {
  const [tab, setTab] = useState<ActiveTab>('shortages');
  const [storeName, setStoreName] = useState('Mi Tienda de Abarrotes');
  const [currencySymbol, setCurrencySymbol] = useState('$');
  const [users, setUsers] = useState<User[]>([]);
  const [activeUserIdState, setActiveUserIdState] = useState<number | null>(() => {
    const saved = localStorage.getItem('tienda_active_user_id');
    return saved ? Number(saved) : null;
  });

  const [categories, setCategories] = useState<Category[]>([]);
  const [shortages, setShortages] = useState<Shortage[]>([]);
  const [shortageCounts, setShortageCounts] = useState<Record<ShortageStatus, number>>({
    pendiente: 0,
    pedido: 0,
    resuelto: 0,
  });
  const [shortageStatusTab, setShortageStatusTab] = useState<ShortageStatus>('pendiente');
  const [loadingShortages, setLoadingShortages] = useState(true);

  const [products, setProducts] = useState<Product[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [loadingProducts, setLoadingProducts] = useState(true);

  const [notifications, setNotifications] = useState<StoreNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toastAlert, setToastAlert] = useState<{ title: string; body: string } | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  // Modales
  const [showAddShortage, setShowAddShortage] = useState(false);
  const [shortageInitialProduct, setShortageInitialProduct] = useState<Product | null>(null);
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [priceModalProduct, setPriceModalProduct] = useState<Product | null>(null);
  const [productFormTarget, setProductFormTarget] = useState<Product | null | undefined>(
    undefined
  );
  const [showNewCategoryModal, setShowNewCategoryModal] = useState(false);
  const [showBatchAdjustModal, setShowBatchAdjustModal] = useState(false);

  const [fiados, setFiados] = useState<Fiado[]>([]);
  const [fiadoCounts, setFiadoCounts] = useState<Record<FiadoEstado, number>>({
    PENDIENTE: 0,
    PAGADO: 0,
  });
  const [fiadoTotalPendiente, setFiadoTotalPendiente] = useState(0);
  const [fiadoEstadoTab, setFiadoEstadoTab] = useState<FiadoEstado>('PENDIENTE');
  const [fiadoSearchQuery, setFiadoSearchQuery] = useState('');
  const [loadingFiados, setLoadingFiados] = useState(true);
  const [showAddFiado, setShowAddFiado] = useState(false);

  const refreshCategories = useCallback(async () => {
    try {
      const res = await api.getCategories();
      setCategories(res.categories);
    } catch {
      // Silencioso
    }
  }, []);

  const handleSelectUser = useCallback((id: number) => {
    setActiveUserId(id);
    setActiveUserIdState(id);
    localStorage.setItem('tienda_active_user_id', String(id));
  }, []);

  const loadInitialMeta = useCallback(async () => {
    try {
      const [health, usersRes, catsRes] = await Promise.all([
        api.getHealth(),
        api.getUsers(),
        api.getCategories(),
      ]);
      setStoreName(health.storeName);
      setCurrencySymbol(health.currencySymbol);
      setUsers(usersRes.users);
      setCategories(catsRes.categories);
      setConnectionError(null);

      if (usersRes.users.length > 0) {
        const saved = localStorage.getItem('tienda_active_user_id');
        const matched = usersRes.users.find((u) => String(u.id) === saved);
        const chosen = matched ? matched.id : usersRes.users[0].id;
        setActiveUserId(chosen);
        setActiveUserIdState(chosen);
      }
    } catch (err) {
      setConnectionError(
        err instanceof Error
          ? `No se pudo conectar con la API/PostgreSQL: ${err.message}`
          : 'No se pudo conectar con el servidor'
      );
    }
  }, []);

  const loadShortages = useCallback(async (status: ShortageStatus) => {
    setLoadingShortages(true);
    try {
      const res = await api.getShortages(status);
      setShortages(res.shortages);
      setShortageCounts(res.counts);
    } catch {
      // Mantiene banner si hay fallo general
    } finally {
      setLoadingShortages(false);
    }
  }, []);

  const loadProducts = useCallback(async (q: string, categoryId: number | null) => {
    setLoadingProducts(true);
    try {
      const res = await api.getProducts({ q, categoryId });
      setProducts(res.products);
    } catch {
      // Mantiene estado
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  const loadFiados = useCallback(async (estado: FiadoEstado, q: string) => {
    setLoadingFiados(true);
    try {
      const res = await api.getFiados(estado, q);
      setFiados(res.fiados);
      setFiadoCounts(res.counts);
      setFiadoTotalPendiente(res.total_pendiente);
    } catch {
      // Mantiene estado
    } finally {
      setLoadingFiados(false);
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await api.getNotifications();
      setNotifications(res.notifications);
      setUnreadCount(res.unread_count);
    } catch {
      // Silencioso
    }
  }, []);

  useEffect(() => {
    loadInitialMeta();
  }, [loadInitialMeta]);

  useEffect(() => {
    loadShortages(shortageStatusTab);
  }, [shortageStatusTab, loadShortages]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadProducts(searchQuery, selectedCategoryId);
    }, 150);
    return () => clearTimeout(timer);
  }, [searchQuery, selectedCategoryId, loadProducts]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadFiados(fiadoEstadoTab, fiadoSearchQuery);
    }, 150);
    return () => clearTimeout(timer);
  }, [fiadoEstadoTab, fiadoSearchQuery, loadFiados]);

  useEffect(() => {
    if (activeUserIdState) {
      setActiveUserId(activeUserIdState);
      loadNotifications();
    }
  }, [activeUserIdState, loadNotifications]);

  // Suscripción SSE en tiempo real para precios y faltantes
  useEffect(() => {
    const sse = new EventSource('/api/events/stream');

    sse.addEventListener('price_changed', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data);
        if (data.notification) {
          setToastAlert({
            title: data.notification.title,
            body: data.notification.body,
          });
          setTimeout(() => setToastAlert(null), 6500);
        }
      } catch {
        // Ignora parseo si viene vacío
      }
      loadProducts(searchQuery, selectedCategoryId);
      loadShortages(shortageStatusTab);
      loadNotifications();
    });

    sse.addEventListener('shortage_updated', () => {
      loadShortages(shortageStatusTab);
    });

    sse.addEventListener('product_updated', () => {
      loadProducts(searchQuery, selectedCategoryId);
    });

    sse.addEventListener('fiado_updated', () => {
      loadFiados(fiadoEstadoTab, fiadoSearchQuery);
    });

    return () => {
      sse.close();
    };
  }, [
    fiadoEstadoTab,
    fiadoSearchQuery,
    loadFiados,
    loadNotifications,
    loadProducts,
    loadShortages,
    searchQuery,
    selectedCategoryId,
    shortageStatusTab,
  ]);

  async function handleUpdateShortageStatus(id: number, status: ShortageStatus) {
    await api.updateShortageStatus(id, status);
    await loadShortages(shortageStatusTab);
  }

  async function handleDeleteShortage(id: number) {
    await api.deleteShortage(id);
    await loadShortages(shortageStatusTab);
  }

  async function handleMarkRead(id: number) {
    await api.markNotificationRead(id);
    await loadNotifications();
  }

  async function handleMarkAllRead() {
    await api.markAllNotificationsRead();
    await loadNotifications();
  }

  async function handleUpdateFiadoEstado(id: number, estado: FiadoEstado) {
    await api.updateFiadoEstado(id, estado);
    await loadFiados(fiadoEstadoTab, fiadoSearchQuery);
  }

  async function handleDeleteFiado(id: number) {
    await api.deleteFiado(id);
    await loadFiados(fiadoEstadoTab, fiadoSearchQuery);
  }

  return (
    <div className="app-shell">
      <Header
        storeName={storeName}
        users={users}
        activeUserId={activeUserIdState}
        unreadCount={unreadCount}
        onSelectUser={handleSelectUser}
        onOpenAlerts={() => setTab('alerts')}
      />

      {toastAlert && (
        <PriceAlertToast
          title={toastAlert.title}
          body={toastAlert.body}
          onOpenAlerts={() => {
            setToastAlert(null);
            setTab('alerts');
          }}
          onClose={() => setToastAlert(null)}
        />
      )}

      <nav className="desktop-tabs" aria-label="Navegación principal">
        <button
          type="button"
          className={`desktop-tab ${tab === 'shortages' ? 'active' : ''}`}
          onClick={() => setTab('shortages')}
        >
          <ClipboardList size={18} />
          Faltantes y Pedidos ({shortageCounts.pendiente ?? 0})
        </button>
        <button
          type="button"
          className={`desktop-tab ${tab === 'catalog' ? 'active' : ''}`}
          onClick={() => setTab('catalog')}
        >
          <Tags size={18} />
          Precios y Catálogo
        </button>
        <button
          type="button"
          className={`desktop-tab ${tab === 'fiados' ? 'active' : ''}`}
          onClick={() => setTab('fiados')}
        >
          <HandCoins size={18} />
          Fiados ({fiadoCounts.PENDIENTE ?? 0})
        </button>
        <button
          type="button"
          className={`desktop-tab ${tab === 'alerts' ? 'active' : ''}`}
          onClick={() => setTab('alerts')}
        >
          <Bell size={18} />
          Alertas de precios {unreadCount > 0 ? `(${unreadCount})` : ''}
        </button>
      </nav>

      <main className="main-container">
        {connectionError && (
          <div className="error-banner">
            {connectionError}. Revisa que PostgreSQL esté activo y el backend corriendo en el puerto 3001.
          </div>
        )}

        {tab === 'shortages' && (
          <ShortagesView
            shortages={shortages}
            counts={shortageCounts}
            activeStatus={shortageStatusTab}
            currencySymbol={currencySymbol}
            loading={loadingShortages}
            onChangeStatusTab={setShortageStatusTab}
            onOpenAddModal={() => {
              setShortageInitialProduct(null);
              setShowAddShortage(true);
            }}
            onOpenWhatsAppModal={() => setShowWhatsAppModal(true)}
            onUpdateStatus={handleUpdateShortageStatus}
            onDelete={handleDeleteShortage}
          />
        )}

        {tab === 'catalog' && (
          <CatalogView
            products={products}
            categories={categories}
            searchQuery={searchQuery}
            selectedCategoryId={selectedCategoryId}
            currencySymbol={currencySymbol}
            loading={loadingProducts}
            canBatchAdjust={users.find((u) => u.id === activeUserIdState)?.role === 'dueno'}
            onSearchChange={setSearchQuery}
            onCategoryChange={setSelectedCategoryId}
            onOpenNewProduct={() => setProductFormTarget(null)}
            onOpenNewCategory={() => setShowNewCategoryModal(true)}
            onOpenBatchAdjust={() => setShowBatchAdjustModal(true)}
            onEditProduct={(prod) => setProductFormTarget(prod)}
            onOpenUpdatePrice={(prod) => setPriceModalProduct(prod)}
            onQuickAddShortage={(prod) => {
              setShortageInitialProduct(prod);
              setShowAddShortage(true);
            }}
          />
        )}

        {tab === 'fiados' && (
          <FiadosView
            fiados={fiados}
            counts={fiadoCounts}
            totalPendiente={fiadoTotalPendiente}
            activeEstado={fiadoEstadoTab}
            searchQuery={fiadoSearchQuery}
            currencySymbol={currencySymbol}
            loading={loadingFiados}
            onChangeEstadoTab={setFiadoEstadoTab}
            onSearchChange={setFiadoSearchQuery}
            onOpenNewFiado={() => setShowAddFiado(true)}
            onUpdateEstado={handleUpdateFiadoEstado}
            onDelete={handleDeleteFiado}
          />
        )}

        {tab === 'alerts' && (
          <NotificationsView
            notifications={notifications}
            unreadCount={unreadCount}
            currencySymbol={currencySymbol}
            onMarkRead={handleMarkRead}
            onMarkAllRead={handleMarkAllRead}
          />
        )}
      </main>

      {/* Navegación táctil inferior para celular */}
      <nav className="bottom-nav" aria-label="Navegación móvil">
        <button
          type="button"
          className={`bottom-nav-btn ${tab === 'shortages' ? 'active' : ''}`}
          onClick={() => setTab('shortages')}
        >
          <ClipboardList size={20} />
          Faltantes ({shortageCounts.pendiente ?? 0})
        </button>
        <button
          type="button"
          className={`bottom-nav-btn ${tab === 'catalog' ? 'active' : ''}`}
          onClick={() => setTab('catalog')}
        >
          <Tags size={20} />
          Precios
        </button>
        <button
          type="button"
          className={`bottom-nav-btn ${tab === 'fiados' ? 'active' : ''}`}
          onClick={() => setTab('fiados')}
        >
          <HandCoins size={20} />
          Fiados ({fiadoCounts.PENDIENTE ?? 0})
        </button>
        <button
          type="button"
          className={`bottom-nav-btn ${tab === 'alerts' ? 'active' : ''}`}
          onClick={() => setTab('alerts')}
        >
          <Bell size={20} />
          Alertas
          {unreadCount > 0 && (
            <span className="badge-count" style={{ top: 4, right: 18 }}>
              {unreadCount}
            </span>
          )}
        </button>
      </nav>

      {showAddShortage && (
        <AddShortageModal
          categories={categories}
          currencySymbol={currencySymbol}
          initialProduct={shortageInitialProduct}
          defaultCategoryId={selectedCategoryId}
          onClose={() => setShowAddShortage(false)}
          onCreated={() => {
            setShowAddShortage(false);
            setShortageStatusTab('pendiente');
            loadShortages('pendiente');
            loadProducts(searchQuery, selectedCategoryId);
          }}
          onCategoryCreated={() => refreshCategories()}
        />
      )}

      {showWhatsAppModal && (
        <WhatsAppModal
          status={shortageStatusTab}
          onClose={() => setShowWhatsAppModal(false)}
        />
      )}

      {priceModalProduct && (
        <UpdatePriceModal
          product={priceModalProduct}
          currencySymbol={currencySymbol}
          onClose={() => setPriceModalProduct(null)}
          onUpdated={() => {
            setPriceModalProduct(null);
            loadProducts(searchQuery, selectedCategoryId);
            loadShortages(shortageStatusTab);
            loadNotifications();
          }}
        />
      )}

      {productFormTarget !== undefined && (
        <ProductFormModal
          categories={categories}
          currencySymbol={currencySymbol}
          product={productFormTarget}
          defaultCategoryId={selectedCategoryId}
          onClose={() => setProductFormTarget(undefined)}
          onSaved={() => {
            setProductFormTarget(undefined);
            loadProducts(searchQuery, selectedCategoryId);
            loadShortages(shortageStatusTab);
            loadNotifications();
          }}
          onCategoryCreated={() => refreshCategories()}
        />
      )}

      {showNewCategoryModal && (
        <CategoryFormModal
          onClose={() => setShowNewCategoryModal(false)}
          onCreated={async (cat) => {
            setShowNewCategoryModal(false);
            await refreshCategories();
            setSelectedCategoryId(cat.id);
          }}
        />
      )}

      {showBatchAdjustModal &&
        users.find((u) => u.id === activeUserIdState)?.role === 'dueno' && (
        <BatchAdjustModal
          products={products}
          onClose={() => setShowBatchAdjustModal(false)}
          onFinished={() => {
            loadProducts(searchQuery, selectedCategoryId);
            loadShortages(shortageStatusTab);
          }}
        />
      )}
      {showAddFiado && (
        <AddFiadoModal
          currencySymbol={currencySymbol}
          activeUserName={
            users.find((u) => u.id === activeUserIdState)?.name || 'Equipo'
          }
          onClose={() => setShowAddFiado(false)}
          onCreated={() => {
            setShowAddFiado(false);
            setFiadoEstadoTab('PENDIENTE');
            loadFiados('PENDIENTE', fiadoSearchQuery);
          }}
        />
      )}
    </div>
  );
}

export default App;
