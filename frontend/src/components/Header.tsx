import { Bell } from 'lucide-react';
import type { User } from '../types';

interface HeaderProps {
  storeName: string;
  users: User[];
  activeUserId: number | null;
  unreadCount: number;
  onSelectUser: (userId: number) => void;
  onOpenAlerts: () => void;
}

export function Header({
  storeName,
  users,
  activeUserId,
  unreadCount,
  onSelectUser,
  onOpenAlerts,
}: HeaderProps) {
  return (
    <header className="app-header">
      <div className="header-inner">
        <div className="brand">
          <div className="brand-badge">TA</div>
          <div>
            <h1 className="brand-title">{storeName}</h1>
            <div className="brand-sub">Faltantes y precios al instante</div>
          </div>
        </div>

        <div className="header-controls">
          <select
            aria-label="Usuario activo"
            className="user-select"
            value={activeUserId ?? ''}
            onChange={(e) => onSelectUser(Number(e.target.value))}
          >
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                👤 {u.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="icon-btn"
            aria-label="Ver alertas de precios"
            onClick={onOpenAlerts}
          >
            <Bell size={20} />
            {unreadCount > 0 && (
              <span className="badge-count">{unreadCount > 99 ? '99+' : unreadCount}</span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
