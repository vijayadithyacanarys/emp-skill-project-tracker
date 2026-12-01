import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import './AdminLayout.css'

export function AdminLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)

  return (
    <div className="admin-layout">
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />
      <div className="admin-layout__body">
        <Topbar onMenuToggle={() => setIsSidebarOpen((prev) => !prev)} />
        <main className="admin-layout__content">
          <div className="admin-layout__container">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
