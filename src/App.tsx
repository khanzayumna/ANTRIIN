import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import './App.css'

type Queue = {
  id: string
  queue_number: string
  customer_name: string
  service_id: string | null
  status: string
  created_at: string
}

type Service = {
  id: string
  name: string
  description?: string | null
  is_active: boolean
  created_at?: string
}

function App() {
  const [queues, setQueues] = useState<Queue[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [activeTab, setActiveTab] = useState<'user' | 'admin'>('user')

  // Form tambah antrean
  const [customerName, setCustomerName] = useState('')
  const [selectedServiceId, setSelectedServiceId] = useState('')
  const [submittingQueue, setSubmittingQueue] = useState(false)

  // Form tambah layanan (Admin)
  const [newServiceName, setNewServiceName] = useState('')
  const [newServiceDesc, setNewServiceDesc] = useState('')
  const [submittingService, setSubmittingService] = useState(false)

  async function loadData(silent = false) {
    if (!silent) setLoading(true)
    setError('')

    const [queueResult, serviceResult] = await Promise.all([
      supabase
        .from('queues')
        .select('*')
        .order('created_at', { ascending: false }),
      supabase
        .from('services')
        .select('*')
        .order('created_at', { ascending: false })
    ])

    if (queueResult.error || serviceResult.error) {
      setError(
        queueResult.error?.message ||
        serviceResult.error?.message ||
        'Gagal mengambil data.'
      )
    } else {
      const fetchedQueues = queueResult.data || []
      const fetchedServices = serviceResult.data || []
      setQueues(fetchedQueues)
      setServices(fetchedServices)

      const firstActive = fetchedServices.find(s => s.is_active)
      if (!selectedServiceId && firstActive) {
        setSelectedServiceId(firstActive.id)
      }
    }

    if (!silent) setLoading(false)
  }

  useEffect(() => {
    loadData()

    // Sinkronisasi Real-time antarperangkat
    const channel = supabase
      .channel('antriin-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'queues' },
        () => loadData(true)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'services' },
        () => loadData(true)
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  // Tambah antrean baru
  async function handleAddQueue(e: React.FormEvent) {
    e.preventDefault()
    if (!customerName.trim()) return

    setSubmittingQueue(true)
    setError('')
    setSuccessMsg('')

    const nextNumber = `A-${String(queues.length + 1).padStart(3, '0')}`

    const { error: insertError } = await supabase.from('queues').insert([
      {
        queue_number: nextNumber,
        customer_name: customerName.trim(),
        service_id: selectedServiceId || null,
        status: 'waiting'
      }
    ])

    if (insertError) {
      setError(`Gagal menambah antrean: ${insertError.message}`)
    } else {
      setSuccessMsg(`Berhasil mengambil nomor antrean ${nextNumber}!`)
      setCustomerName('')
      await loadData(true)
    }

    setSubmittingQueue(false)
  }

  // Ubah status antrean (Panggil / Selesai / Menunggu)
  async function handleUpdateStatus(id: string, newStatus: string) {
    setError('')
    const { error: updateError } = await supabase
      .from('queues')
      .update({ status: newStatus })
      .eq('id', id)

    if (updateError) {
      setError(`Gagal mengubah status: ${updateError.message}`)
    } else {
      await loadData(true)
    }
  }

  // Tambah layanan baru (Admin)
  async function handleAddService(e: React.FormEvent) {
    e.preventDefault()
    if (!newServiceName.trim()) return

    setSubmittingService(true)
    setError('')

    const { error: insertError } = await supabase.from('services').insert([
      {
        name: newServiceName.trim(),
        description: newServiceDesc.trim() || null,
        is_active: true
      }
    ])

    if (insertError) {
      setError(`Gagal menambah layanan: ${insertError.message}`)
    } else {
      setNewServiceName('')
      setNewServiceDesc('')
      await loadData(true)
    }

    setSubmittingService(false)
  }

  // Aktif / nonaktifkan layanan
  async function handleToggleService(service: Service) {
    const { error: updateError } = await supabase
      .from('services')
      .update({ is_active: !service.is_active })
      .eq('id', service.id)

    if (updateError) {
      setError(`Gagal mengubah layanan: ${updateError.message}`)
    } else {
      await loadData(true)
    }
  }

  const waiting = queues.filter(q => q.status === 'waiting').length
  const called = queues.filter(q => q.status === 'called').length
  const completed = queues.filter(q => q.status === 'completed').length
  const activeCalledQueue = queues.find(q => q.status === 'called')

  const getServiceName = (serviceId: string | null) => {
    if (!serviceId) return '-'
    return services.find(s => s.id === serviceId)?.name || '-'
  }

  const renderStatusBadge = (status: string) => {
    const map: Record<string, { label: string; bg: string; color: string }> = {
      waiting: { label: 'Menunggu', bg: '#fef3c7', color: '#92400e' },
      called: { label: 'Dipanggil', bg: '#dbeafe', color: '#1e40af' },
      completed: { label: 'Selesai', bg: '#dcfce7', color: '#166534' }
    }
    const item = map[status] || { label: status, bg: '#edf0f5', color: '#17233c' }
    return (
      <span style={{
        background: item.bg,
        color: item.color,
        padding: '4px 10px',
        borderRadius: '999px',
        fontSize: '12px',
        fontWeight: 600
      }}>
        {item.label}
      </span>
    )
  }

  const styles = {
    page: {
      minHeight: '100vh',
      background: '#f4f6fb',
      color: '#17233c',
      fontFamily: 'Arial, sans-serif',
      padding: '16px',
      boxSizing: 'border-box' as const
    },
    container: {
      maxWidth: '1100px',
      margin: '0 auto'
    },
    card: {
      background: '#ffffff',
      borderRadius: '14px',
      padding: '20px',
      boxShadow: '0 3px 14px rgba(20,35,60,0.06)'
    },
    button: {
      background: '#172d50',
      color: 'white',
      border: 'none',
      borderRadius: '9px',
      padding: '10px 16px',
      cursor: 'pointer',
      fontWeight: 600,
      fontSize: '14px'
    },
    input: {
      width: '100%',
      padding: '10px 12px',
      borderRadius: '9px',
      border: '1px solid #cbd5e1',
      fontSize: '14px',
      boxSizing: 'border-box' as const,
      marginTop: '6px'
    },
    muted: {
      color: '#718096',
      fontSize: '13px'
    }
  }

  return (
    <main style={styles.page}>
      <div style={styles.container}>
        <header style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '22px'
        }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '26px' }}>ANTRIIN</h1>
            <p style={{ ...styles.muted, margin: '4px 0 0' }}>
              Smart Queue Management System · TEFA FORTIS
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              style={{
                ...styles.button,
                background: activeTab === 'user' ? '#172d50' : '#e2e8f0',
                color: activeTab === 'user' ? '#ffffff' : '#17233c'
              }}
              onClick={() => setActiveTab('user')}
            >
              Halaman Pengguna
            </button>
            <button
              style={{
                ...styles.button,
                background: activeTab === 'admin' ? '#172d50' : '#e2e8f0',
                color: activeTab === 'admin' ? '#ffffff' : '#17233c'
              }}
              onClick={() => setActiveTab('admin')}
            >
              Dashboard Admin
            </button>
            <button style={styles.button} onClick={() => loadData()}>
              ↻ Refresh
            </button>
          </div>
        </header>

        {/* Banner Nomor Sedang Dipanggil */}
        <section style={{
          ...styles.card,
          background: '#172d50',
          color: '#ffffff',
          marginBottom: '20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px'
        }}>
          <div>
            <p style={{ margin: 0, fontSize: '13px', opacity: 0.85 }}>
              SEDANG DIPANGGIL SEKARANG
            </p>
            <h2 style={{ margin: '6px 0 0', fontSize: '32px' }}>
              {activeCalledQueue ? activeCalledQueue.queue_number : '-'}
            </h2>
          </div>
          {activeCalledQueue && (
            <div style={{ textAlign: 'right' }}>
              <strong style={{ fontSize: '16px' }}>{activeCalledQueue.customer_name}</strong>
              <p style={{ margin: '4px 0 0', fontSize: '13px', opacity: 0.85 }}>
                {getServiceName(activeCalledQueue.service_id)}
              </p>
            </div>
          )}
        </section>

        {/* Kartu Statistik */}
        <section style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
          gap: '14px',
          marginBottom: '20px'
        }}>
          {[
            { label: 'Total Antrean', value: queues.length },
            { label: 'Menunggu', value: waiting },
            { label: 'Dipanggil', value: called },
            { label: 'Selesai', value: completed }
          ].map(item => (
            <div key={item.label} style={styles.card}>
              <p style={{ ...styles.muted, margin: 0 }}>{item.label}</p>
              <h2 style={{ fontSize: '28px', margin: '8px 0 0' }}>{item.value}</h2>
            </div>
          ))}
        </section>

        {error && (
          <div style={{ ...styles.card, color: '#b42318', marginBottom: '18px' }}>
            {error}
          </div>
        )}

        {successMsg && (
          <div style={{ ...styles.card, color: '#166534', marginBottom: '18px' }}>
            {successMsg}
          </div>
        )}

        {/* TAB HALAMAN PENGGUNA */}
        {activeTab === 'user' && (
          <section style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: '20px',
            marginBottom: '20px'
          }}>
            <div style={styles.card}>
              <h3 style={{ marginTop: 0 }}>Ambil Nomor Antrean</h3>
              <form onSubmit={handleAddQueue}>
                <div style={{ marginBottom: '14px' }}>
                  <label style={{ fontSize: '13px', fontWeight: 600 }}>Nama Pelanggan</label>
                  <input
                    type="text"
                    placeholder="Masukkan nama Anda"
                    value={customerName}
                    onChange={e => setCustomerName(e.target.value)}
                    style={styles.input}
                    required
                  />
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <label style={{ fontSize: '13px', fontWeight: 600 }}>Pilih Layanan</label>
                  <select
                    value={selectedServiceId}
                    onChange={e => setSelectedServiceId(e.target.value)}
                    style={styles.input}
                  >
                    <option value="">-- Pilih Layanan --</option>
                    {services
                      .filter(s => s.is_active)
                      .map(service => (
                        <option key={service.id} value={service.id}>
                          {service.name}
                        </option>
                      ))}
                  </select>
                </div>

                <button
                  type="submit"
                  style={{ ...styles.button, width: '100%' }}
                  disabled={submittingQueue}
                >
                  {submittingQueue ? 'Menyimpan...' : '+ Ambil Antrean'}
                </button>
              </form>
            </div>

            <div style={styles.card}>
              <h3 style={{ marginTop: 0 }}>Layanan Tersedia</h3>
              {loading ? (
                <p style={styles.muted}>Memuat layanan...</p>
              ) : services.length === 0 ? (
                <p style={styles.muted}>Belum ada layanan.</p>
              ) : (
                services.map(service => (
                  <div key={service.id} style={{
                    padding: '12px 0',
                    borderBottom: '1px solid #edf0f5'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>{service.name}</strong>
                      <span style={{
                        fontSize: '12px',
                        color: service.is_active ? '#166534' : '#718096',
                        fontWeight: 600
                      }}>
                        {service.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </div>
                    {service.description && (
                      <p style={{ ...styles.muted, margin: '4px 0 0' }}>{service.description}</p>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* TAB DASHBOARD ADMIN: KELOLA LAYANAN */}
        {activeTab === 'admin' && (
          <section style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: '20px',
            marginBottom: '20px'
          }}>
            <div style={styles.card}>
              <h3 style={{ marginTop: 0 }}>Tambah Layanan Baru</h3>
              <form onSubmit={handleAddService}>
                <div style={{ marginBottom: '12px' }}>
                  <label style={{ fontSize: '13px', fontWeight: 600 }}>Nama Layanan</label>
                  <input
                    type="text"
                    placeholder="Contoh: Loket Pembayaran"
                    value={newServiceName}
                    onChange={e => setNewServiceName(e.target.value)}
                    style={styles.input}
                    required
                  />
                </div>
                <div style={{ marginBottom: '14px' }}>
                  <label style={{ fontSize: '13px', fontWeight: 600 }}>Deskripsi (Opsional)</label>
                  <input
                    type="text"
                    placeholder="Keterangan singkat layanan"
                    value={newServiceDesc}
                    onChange={e => setNewServiceDesc(e.target.value)}
                    style={styles.input}
                  />
                </div>
                <button
                  type="submit"
                  style={{ ...styles.button, width: '100%' }}
                  disabled={submittingService}
                >
                  {submittingService ? 'Menyimpan...' : '+ Tambah Layanan'}
                </button>
              </form>
            </div>

            <div style={styles.card}>
              <h3 style={{ marginTop: 0 }}>Kelola Layanan</h3>
              {services.length === 0 ? (
                <p style={styles.muted}>Belum ada layanan.</p>
              ) : (
                services.map(service => (
                  <div key={service.id} style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 0',
                    borderBottom: '1px solid #edf0f5'
                  }}>
                    <div>
                      <strong>{service.name}</strong>
                      <p style={{ ...styles.muted, margin: '2px 0 0' }}>
                        {service.is_active ? 'Status: Aktif' : 'Status: Nonaktif'}
                      </p>
                    </div>
                    <button
                      onClick={() => handleToggleService(service)}
                      style={{
                        ...styles.button,
                        padding: '7px 12px',
                        fontSize: '12px',
                        background: service.is_active ? '#e2e8f0' : '#166534',
                        color: service.is_active ? '#17233c' : '#ffffff'
                      }}
                    >
                      {service.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* DAFTAR ANTREAN (TAMPIL DI KEDUA TAB) */}
        <section style={styles.card}>
          <h3 style={{ marginTop: 0 }}>Daftar Antrean</h3>

          {loading ? (
            <p style={styles.muted}>Mengambil data antrean...</p>
          ) : queues.length === 0 ? (
            <p style={styles.muted}>Belum ada data antrean di database.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{
                width: '100%',
                borderCollapse: 'collapse',
                textAlign: 'left',
                fontSize: '14px'
              }}>
                <thead>
                  <tr>
                    <th style={{ padding: '12px 8px' }}>Nomor</th>
                    <th style={{ padding: '12px 8px' }}>Pelanggan</th>
                    <th style={{ padding: '12px 8px' }}>Layanan</th>
                    <th style={{ padding: '12px 8px' }}>Status</th>
                    {activeTab === 'admin' && (
                      <th style={{ padding: '12px 8px' }}>Aksi Admin</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {queues.map(queue => (
                    <tr key={queue.id}>
                      <td style={{ padding: '12px 8px', borderTop: '1px solid #edf0f5' }}>
                        <strong>{queue.queue_number}</strong>
                      </td>
                      <td style={{ padding: '12px 8px', borderTop: '1px solid #edf0f5' }}>
                        {queue.customer_name}
                      </td>
                      <td style={{ padding: '12px 8px', borderTop: '1px solid #edf0f5' }}>
                        {getServiceName(queue.service_id)}
                      </td>
                      <td style={{ padding: '12px 8px', borderTop: '1px solid #edf0f5' }}>
                        {renderStatusBadge(queue.status)}
                      </td>
                      {activeTab === 'admin' && (
                        <td style={{ padding: '12px 8px', borderTop: '1px solid #edf0f5' }}>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            {queue.status === 'waiting' && (
                              <button
                                onClick={() => handleUpdateStatus(queue.id, 'called')}
                                style={{ ...styles.button, padding: '6px 10px', fontSize: '12px' }}
                              >
                                Panggil
                              </button>
                            )}
                            {queue.status !== 'completed' && (
                              <button
                                onClick={() => handleUpdateStatus(queue.id, 'completed')}
                                style={{
                                  ...styles.button,
                                  padding: '6px 10px',
                                  fontSize: '12px',
                                  background: '#166534'
                                }}
                              >
                                Selesai
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <footer style={{ marginTop: '28px', textAlign: 'center', ...styles.muted }}>
          ANTRIIN · TEFA FORTIS
        </footer>
      </div>
    </main>
  )
}

export default App