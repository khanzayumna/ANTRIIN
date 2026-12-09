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
  is_active: boolean
}

function App() {
  const [queues, setQueues] = useState<Queue[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadData() {
    setLoading(true)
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
      setQueues(queueResult.data || [])
      setServices(serviceResult.data || [])
    }

    setLoading(false)
  }

  useEffect(() => {
    loadData()
  }, [])

  const waiting = queues.filter(q => q.status === 'waiting').length
  const called = queues.filter(q => q.status === 'called').length
  const completed = queues.filter(q => q.status === 'completed').length

  const styles = {
    page: {
      minHeight: '100vh',
      background: '#f4f6fb',
      color: '#17233c',
      fontFamily: 'Arial, sans-serif',
      padding: '24px',
      boxSizing: 'border-box' as const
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
      padding: '11px 18px',
      cursor: 'pointer',
      fontWeight: 600
    },
    muted: {
      color: '#718096',
      fontSize: '13px'
    }
  }

  return (
    <main style={styles.page}>
      <header style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '15px',
        marginBottom: '28px'
      }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '28px' }}>
            ANTRIIN
          </h1>
          <p style={styles.muted}>
            Smart Queue Management System · TEFA FORTIS
          </p>
        </div>

        <button style={styles.button} onClick={loadData}>
          ↻ Refresh Data
        </button>
      </header>

      <section style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
        gap: '16px',
        marginBottom: '24px'
      }}>
        {[
          { label: 'Total Antrean', value: queues.length },
          { label: 'Menunggu', value: waiting },
          { label: 'Dipanggil', value: called },
          { label: 'Selesai', value: completed }
        ].map(item => (
          <div key={item.label} style={styles.card}>
            <p style={styles.muted}>{item.label}</p>
            <h2 style={{ fontSize: '30px', margin: '8px 0 0' }}>
              {item.value}
            </h2>
          </div>
        ))}
      </section>

      {error && (
        <div style={{
          ...styles.card,
          color: '#b42318',
          marginBottom: '20px'
        }}>
          Gagal memuat data: {error}
        </div>
      )}

      <section style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
        gap: '20px'
      }}>
        <div style={styles.card}>
          <h3>Layanan</h3>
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
                <strong>{service.name}</strong>
                <p style={styles.muted}>
                  {service.is_active ? 'Aktif' : 'Tidak aktif'}
                </p>
              </div>
            ))
          )}
        </div>

        <div style={styles.card}>
          <h3>Daftar Antrean</h3>

          {loading ? (
            <p style={styles.muted}>Mengambil data antrean...</p>
          ) : queues.length === 0 ? (
            <p style={styles.muted}>
              Belum ada data antrean di database.
            </p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{
                width: '100%',
                borderCollapse: 'collapse',
                textAlign: 'left'
              }}>
                <thead>
                  <tr>
                    <th style={{ padding: '12px 8px' }}>Nomor</th>
                    <th style={{ padding: '12px 8px' }}>Pelanggan</th>
                    <th style={{ padding: '12px 8px' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {queues.map(queue => (
                    <tr key={queue.id}>
                      <td style={{
                        padding: '12px 8px',
                        borderTop: '1px solid #edf0f5'
                      }}>
                        <strong>{queue.queue_number}</strong>
                      </td>
                      <td style={{
                        padding: '12px 8px',
                        borderTop: '1px solid #edf0f5'
                      }}>
                        {queue.customer_name}
                      </td>
                      <td style={{
                        padding: '12px 8px',
                        borderTop: '1px solid #edf0f5'
                      }}>
                        {queue.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <footer style={{
        marginTop: '30px',
        textAlign: 'center',
        ...styles.muted
      }}>
        ANTRIIN · TEFA FORTIS
      </footer>
    </main>
  )
}

export default App