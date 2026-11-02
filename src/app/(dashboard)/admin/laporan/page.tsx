'use client';

import React, { useState, useEffect } from 'react';
import DashboardAdminLayout from '@/components/dashboard/DashboardAdminLayout';
import { supabase } from '@/lib/supabase';
import { 
  Users, GraduationCap, UserCircle, Search, 
  Printer, ArrowLeft, BookOpen, Calendar, 
  FileText, Loader2, Filter, Archive
} from 'lucide-react';

export default function LaporanKomprehensifPage() {
  const [mounted, setMounted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  
  // States Data dari Supabase
  const [usersList, setUsersList] = useState<any[]>([]);
  const [activeRoleFilter, setActiveRoleFilter] = useState('Pelajar');
  
  // States Carian & Filter Baharu
  const [searchQuery, setSearchQuery] = useState('');
  const [filterKelas, setFilterKelas] = useState('');
  const [filterJantina, setFilterJantina] = useState('');
  
  // States Profil Terpilih
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [userHafazan, setUserHafazan] = useState<any[]>([]);
  const [hafazanTerdahuluInfo, setHafazanTerdahuluInfo] = useState({ jumlahJuzuk: 0, prestasi: '-', surahTerakhir: '-' });
  const [userKehadiran, setUserKehadiran] = useState<any[]>([]);
  const [userWaris, setUserWaris] = useState<any>({ utama: null, kedua: null });
  
  // States Khusus Profil Waris
  const [jumlahAnak, setJumlahAnak] = useState<number>(0);
  const [namaAnak, setNamaAnak] = useState<string>('-');

  // States UI
  const [activeTab, setActiveTab] = useState('profil');
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [printOptions, setPrintOptions] = useState({ profil: true, waris: true, hafazan: true, kehadiran: true });

  // 1. FETCH SENARAI SEMUA PENGGUNA & PADANKAN KELAS
  useEffect(() => {
    setMounted(true);
    fetchSemuaPengguna();
  }, []);

  const fetchSemuaPengguna = async () => {
    setIsLoading(true);
    try {
      const { data: profiles, error: errProfiles } = await supabase
        .from('profiles')
        .select('*')
        .order('full_name', { ascending: true });

      const { data: classesData } = await supabase
        .from('classes')
        .select('*');

      if (errProfiles) throw errProfiles;

      if (profiles) {
        const classMap: Record<string, string> = {};
        if (classesData) {
          classesData.forEach(c => {
            classMap[c.id] = c.name || c.nama_kelas || `Kelas ${c.id.substring(0,4)}`;
          });
        }

        const formattedUsers = profiles.map(p => {
          let namaKelasDitemui = 'Tiada Kelas';
          let idKelasPelajar = p.class_id || p.kelas_id;
          
          if (classesData && idKelasPelajar) {
            const kelasMatch = classesData.find(c => c.id == idKelasPelajar);
            if (kelasMatch) {
              namaKelasDitemui = kelasMatch.name || kelasMatch.nama_kelas || kelasMatch.title || `Kelas ${kelasMatch.id}`;
            }
          }

          if (namaKelasDitemui === 'Tiada Kelas' && (p.class_name || p.nama_kelas || p.kelas)) {
            namaKelasDitemui = p.class_name || p.nama_kelas || p.kelas;
          }

          return {
            id: p.id,
            name: p.full_name || p.name || 'Tiada Nama',
            role: p.role || 'Pelajar',
            status: p.status || 'Aktif',
            ic: p.ic_number || p.ic || '-',
            phone: p.phone || p.no_telefon || '-',
            email: p.email || '-',
            jantina: p.gender || p.jantina || '-',
            tarikhLahir: p.birth_date ? new Date(p.birth_date).toLocaleDateString('ms-MY') : '-',
            tarikhDaftar: p.created_at ? new Date(p.created_at).toLocaleDateString('ms-MY') : '-',
            alamat: p.address || p.alamat || '-',
            kelas: namaKelasDitemui,
            guru: p.teacher_name || p.guru_nama || 'Tiada GP',
            tanggungan: p.student_name || p.tanggungan || '-',
            // Simpan jumlah juzuk profil jika wujud di DB
            juzuk_dihafaz: p.juzuk_dihafaz || p.jumlah_juzuk || p.total_juzuk || p.juzuk || null 
          };
        });
        setUsersList(formattedUsers);
      }
    } catch (err) {
      console.error('Ralat menarik data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // 2. FETCH DATA SPESIFIK APABILA PENGGUNA DIPILIH
  useEffect(() => {
    if (!selectedUser) return;

    const fetchDetailPengguna = async () => {
      // RESET DATA
      setUserHafazan([]);
      setHafazanTerdahuluInfo({ jumlahJuzuk: 0, prestasi: '-', surahTerakhir: '-' });
      setUserKehadiran([]);
      setUserWaris({ utama: null, kedua: null });
      setJumlahAnak(0);
      setNamaAnak('-');

      // TARIK DATA KEHADIRAN
      if (selectedUser.role !== 'Waris') {
        const { data: hadirData } = await supabase
          .from('attendance')
          .select('*')
          .eq('user_id', selectedUser.id)
          .order('date', { ascending: false });

        if (hadirData) {
          const formatHadir = hadirData.map(h => {
            const d = new Date(h.date);
            return {
              tahun: d.getFullYear().toString(),
              bulan: d.toLocaleDateString('ms-MY', { month: 'long' }),
              minggu: `Minggu ${Math.ceil(d.getDate() / 7)}`,
              tarikh: d.toLocaleDateString('ms-MY'),
              status: h.status || 'Hadir'
            };
          });
          setUserKehadiran(formatHadir);
        }
      }

      // DATA KHUSUS PELAJAR (Hafazan & Waris)
      if (selectedUser.role === 'Pelajar') {
        const { data: hafazanData } = await supabase
          .from('evaluations')
          .select('*')
          .eq('student_id', selectedUser.id)
          .order('created_at', { ascending: false });

        if (hafazanData && hafazanData.length > 0) {
          
          const formatHafazan = hafazanData.slice(0, 5).map(hf => ({
            tarikh: new Date(hf.created_at).toLocaleDateString('ms-MY'),
            // TAMPALAN FIX: Sandaran (fallback) ke hf.surah jika hf.juzuk kosong
            juzuk: hf.juzuk || hf.juz || hf.surah || '-', 
            halaman: hf.halaman || '-',
            gred: hf.gred || '-'
          }));
          setUserHafazan(formatHafazan);

          // PENGIRAAN HAFAZAN TERDAHULU
          // TAMPALAN FIX: Masukkan h.surah dalam carian set unik jika juzuk tiada
          const uniqueJuzuk = new Set(
            hafazanData
              .map(h => h.juzuk || h.juz || h.surah)
              .filter(j => j && j !== '-' && j !== '')
          );
          
          const gredCounts: Record<string, number> = {};
          hafazanData.forEach(h => {
            if(h.gred && h.gred !== '-') {
              gredCounts[h.gred] = (gredCounts[h.gred] || 0) + 1;
            }
          });
          let dominantGred = '-';
          let maxCount = 0;
          for(const gred in gredCounts) {
            if(gredCounts[gred] > maxCount) {
              maxCount = gredCounts[gred];
              dominantGred = gred;
            }
          }

          let surahAkhir = '-';
          if (hafazanData.length > 5) {
             surahAkhir = hafazanData[5].surah || '-';
          } else {
             surahAkhir = hafazanData[hafazanData.length - 1].surah || '-';
          }

          setHafazanTerdahuluInfo({
            // Jika ada data di profil, guna data profil. Jika tidak, kira sendiri dari rekod unik.
            jumlahJuzuk: selectedUser.juzuk_dihafaz || uniqueJuzuk.size,
            prestasi: dominantGred !== '-' ? `Majoriti ${dominantGred}` : 'Tiada Rekod',
            surahTerakhir: surahAkhir
          });
        }

        const { data: warisData } = await supabase
          .from('parents')
          .select('*')
          .eq('student_id', selectedUser.id)
          .limit(2);

        if (warisData && warisData.length > 0) {
          setUserWaris({
            utama: warisData[0] || null,
            kedua: warisData[1] || null
          });
        }
      }

      // DATA KHUSUS WARIS
      if (selectedUser.role === 'Waris') {
        let kira = 0;
        let listNama = [];

        const { data: anakDariParents } = await supabase
          .from('parents')
          .select('student_name, student_id')
          .eq('parent_id', selectedUser.id);
        
        if (anakDariParents && anakDariParents.length > 0) {
          kira = anakDariParents.length;
          listNama = anakDariParents.map(a => a.student_name || 'Pelajar').filter(Boolean);
        } else {
          const { data: anakDariProfiles } = await supabase
            .from('profiles')
            .select('full_name, name')
            .eq('role', 'Pelajar')
            .or(`parent_id.eq.${selectedUser.id},waris_id.eq.${selectedUser.id}`);
            
          if (anakDariProfiles && anakDariProfiles.length > 0) {
            kira = anakDariProfiles.length;
            listNama = anakDariProfiles.map(p => p.full_name || p.name).filter(Boolean);
          }
        }
        
        setJumlahAnak(kira);
        setNamaAnak(listNama.length > 0 ? listNama.join(', ') : 'Tiada rekod tanggungan dipautkan');
      }
    };

    fetchDetailPengguna();
  }, [selectedUser]);

  const senaraiKelasUnik = Array.from(new Set(
    usersList
      .filter(u => u.kelas && u.kelas !== 'Tiada Kelas' && u.kelas !== '-')
      .map(u => u.kelas)
  )).sort();

  const filteredUsers = usersList.filter(u => {
    const matchRole = u.role === activeRoleFilter;
    const searchLower = searchQuery.toLowerCase();
    const matchSearch = 
      u.name.toLowerCase().includes(searchLower) ||
      u.id.toLowerCase().includes(searchLower) ||
      (u.ic && u.ic.toLowerCase().includes(searchLower));
      
    const matchKelas = filterKelas === '' || u.kelas === filterKelas;
    const matchJantina = filterJantina === '' || (u.jantina && u.jantina.toLowerCase() === filterJantina.toLowerCase());

    return matchRole && matchSearch && matchKelas && matchJantina;
  });

  const handleRoleChange = (role: string) => {
    setActiveRoleFilter(role);
    setSearchQuery('');
    setFilterKelas('');
    setFilterJantina('');
  };

  const handlePrint = () => {
    setShowPrintModal(false);
    setTimeout(() => { window.print(); }, 100);
  };

  const labelStyle = { display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' as const };
  const valueStyle = { margin: '0.35rem 0 0 0', fontWeight: 400, color: '#0f172a', fontSize: '0.95rem' };

  if (!mounted) return <div style={{ minHeight: '100vh', backgroundColor: '#f8fafc' }}></div>;

  if (isLoading) {
    return (
      <DashboardAdminLayout>
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
          <Loader2 className="animate-spin" size={40} color="#0062ff" />
        </div>
      </DashboardAdminLayout>
    );
  }

  const jumlahHadir = userKehadiran.filter(k => k.status.toLowerCase().includes('hadir') && !k.status.toLowerCase().includes('tidak')).length;
  const jumlahTidakHadir = userKehadiran.filter(k => k.status.toLowerCase().includes('tidak')).length;
  const totalKehadiran = jumlahHadir + jumlahTidakHadir;
  const peratusHadir = totalKehadiran > 0 ? Math.round((jumlahHadir / totalKehadiran) * 100) : 100;

  return (
    <DashboardAdminLayout>
      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          body * { visibility: hidden; }
          .print-area, .print-area * { visibility: visible; }
          .print-area { position: absolute; left: 0; top: 0; width: 100%; padding: 20px; background: white; }
          .no-print { display: none !important; }
          .print-section { display: block !important; page-break-inside: avoid; margin-bottom: 30px; }
        }
      `}} />

      <div style={{ maxWidth: '1240px', margin: '0 auto', paddingBottom: '3rem', fontFamily: 'sans-serif' }}>

        {!selectedUser ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* HEADER & FILTER */}
            <div style={{ background: '#ffffff', padding: '1.5rem', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
              <h1 style={{ margin: '0 0 0.5rem 0', fontSize: '1.5rem', fontWeight: 800, color: '#0f172a' }}>Laporan Komprehensif & Cetakan</h1>
              <p style={{ margin: '0 0 1.5rem 0', color: '#64748b', fontSize: '0.9rem', fontWeight: 400 }}>Cari dan tapis rekod pengguna untuk menjana laporan lengkap.</p>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                  <div style={{ display: 'flex', background: '#f1f5f9', padding: '0.25rem', borderRadius: '12px', gap: '0.25rem' }}>
                    {['Pelajar', 'Guru', 'Waris'].map(role => (
                      <button
                        key={role}
                        onClick={() => handleRoleChange(role)}
                        style={{
                          display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1.2rem', 
                          borderRadius: '8px', border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: '0.85rem',
                          background: activeRoleFilter === role ? '#ffffff' : 'transparent',
                          color: activeRoleFilter === role ? '#0062ff' : '#64748b',
                          boxShadow: activeRoleFilter === role ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                          transition: 'all 0.2s'
                        }}
                      >
                        {role === 'Pelajar' && <Users size={16} />}
                        {role === 'Guru' && <GraduationCap size={16} />}
                        {role === 'Waris' && <UserCircle size={16} />}
                        {role}
                      </button>
                    ))}
                  </div>

                  <div style={{ position: 'relative', flex: '1', minWidth: '280px', maxWidth: '400px' }}>
                    <div style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', display: 'flex' }}>
                      <Search size={18} />
                    </div>
                    <input 
                      type="text" 
                      placeholder="Cari Nama, ID, atau No. IC..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      style={{ width: '100%', padding: '0.7rem 1rem 0.7rem 2.5rem', borderRadius: '12px', border: '1px solid #cbd5e1', background: '#f8fafc', outline: 'none', fontSize: '0.9rem', boxSizing: 'border-box', fontWeight: 400 }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', paddingTop: '1rem', borderTop: '1px solid #f1f5f9', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#64748b', fontSize: '0.85rem', fontWeight: 600 }}>
                    <Filter size={16} /> Tapis:
                  </div>

                  {activeRoleFilter !== 'Waris' && (
                    <select 
                      value={filterKelas} 
                      onChange={(e) => setFilterKelas(e.target.value)}
                      style={{ padding: '0.6rem 1rem', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#f8fafc', color: '#334155', fontSize: '0.85rem', outline: 'none', cursor: 'pointer' }}
                    >
                      <option value="">Semua Kelas</option>
                      {senaraiKelasUnik.map(k => (
                        <option key={k as string} value={k as string}>{k as string}</option>
                      ))}
                    </select>
                  )}

                  <select 
                    value={filterJantina} 
                    onChange={(e) => setFilterJantina(e.target.value)}
                    style={{ padding: '0.6rem 1rem', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#f8fafc', color: '#334155', fontSize: '0.85rem', outline: 'none', cursor: 'pointer' }}
                  >
                    <option value="">Semua Jantina</option>
                    <option value="Lelaki">Lelaki</option>
                    <option value="Perempuan">Perempuan</option>
                  </select>
                  
                  <span style={{ marginLeft: 'auto', fontSize: '0.8rem', color: '#94a3b8', fontWeight: 600 }}>
                    Memaparkan {filteredUsers.length} rekod
                  </span>
                </div>

              </div>
            </div>

            {/* JADUAL SENARAI PENGGUNA */}
            <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 2px 4px rgba(0,0,0,0.02)', overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
                <thead>
                  <tr>
                    <th style={{ background: '#f8fafc', padding: '1rem', borderBottom: '2px solid #e2e8f0', color: '#64748b', width: '60px', textAlign: 'center', fontWeight: 700 }}>Bil.</th>
                    <th style={{ background: '#f8fafc', padding: '1rem', borderBottom: '2px solid #e2e8f0', color: '#64748b', fontWeight: 700 }}>ID Pengguna</th>
                    <th style={{ background: '#f8fafc', padding: '1rem', borderBottom: '2px solid #e2e8f0', color: '#64748b', fontWeight: 700 }}>Nama Penuh</th>
                    <th style={{ background: '#f8fafc', padding: '1rem', borderBottom: '2px solid #e2e8f0', color: '#64748b', fontWeight: 700 }}>No. IC</th>
                    <th style={{ background: '#f8fafc', padding: '1rem', borderBottom: '2px solid #e2e8f0', color: '#64748b', fontWeight: 700 }}>Maklumat Tambahan</th>
                    <th style={{ background: '#f8fafc', padding: '1rem', borderBottom: '2px solid #e2e8f0', color: '#64748b', textAlign: 'center', fontWeight: 700 }}>Tindakan</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.length > 0 ? filteredUsers.map((user, index) => (
                    <tr 
                      key={user.id} 
                      onClick={() => { setSelectedUser(user); setActiveTab('profil'); }}
                      style={{ cursor: 'pointer', transition: 'background 0.2s' }}
                      onMouseOver={(e) => e.currentTarget.style.background = '#f8fafc'}
                      onMouseOut={(e) => e.currentTarget.style.background = 'transparent'}
                    >
                      <td style={{ padding: '1rem', borderBottom: '1px solid #f1f5f9', textAlign: 'center', fontWeight: 400, color: '#94a3b8' }}>{index + 1}</td>
                      <td style={{ padding: '1rem', borderBottom: '1px solid #f1f5f9', fontWeight: 400, color: '#475569' }}>{user.id.substring(0,8)}...</td>
                      <td style={{ padding: '1rem', borderBottom: '1px solid #f1f5f9', fontWeight: 400, color: '#0f172a' }}>
                        {user.name}
                        {user.jantina && user.jantina !== '-' && (
                          <span style={{ display: 'block', fontSize: '0.7rem', color: '#94a3b8', marginTop: '0.2rem' }}>Jantina: {user.jantina}</span>
                        )}
                      </td>
                      <td style={{ padding: '1rem', borderBottom: '1px solid #f1f5f9', fontWeight: 400, color: '#475569' }}>{user.ic}</td>
                      <td style={{ padding: '1rem', borderBottom: '1px solid #f1f5f9', fontSize: '0.85rem', color: '#475569', fontWeight: 400 }}>
                        {user.role === 'Pelajar' ? `Kelas: ${user.kelas}` : user.role === 'Guru' ? `Ditugaskan: ${user.kelas}` : `Tanggungan: ${user.tanggungan}`}
                      </td>
                      <td style={{ padding: '1rem', borderBottom: '1px solid #f1f5f9', textAlign: 'center' }}>
                        <button 
                          style={{ padding: '0.4rem 0.8rem', background: '#eff6ff', color: '#0062ff', border: 'none', borderRadius: '6px', fontWeight: 600, fontSize: '0.75rem', cursor: 'pointer' }}
                          onMouseOver={(e) => { e.currentTarget.style.background = '#0062ff'; e.currentTarget.style.color = '#fff'; }}
                          onMouseOut={(e) => { e.currentTarget.style.background = '#eff6ff'; e.currentTarget.style.color = '#0062ff'; }}
                        >
                          Lihat Profil
                        </button>
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={6} style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8', fontStyle: 'italic', fontWeight: 400 }}>Tiada rekod pengguna dijumpai dengan kriteria tapisan ini.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (

          /* =========================================
             PANDANGAN 2: PROFIL & LAPORAN TERPERINCI
             ========================================= */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <button 
                onClick={() => { setSelectedUser(null); setUserHafazan([]); setUserKehadiran([]); setUserWaris({utama:null, kedua:null}); }}
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1.2rem', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px', cursor: 'pointer', fontWeight: 600, color: '#475569' }}
              >
                <ArrowLeft size={16} /> Kembali
              </button>
              
              <button 
                onClick={() => setShowPrintModal(true)}
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1.5rem', background: '#0062ff', color: '#ffffff', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: 700, boxShadow: '0 4px 6px rgba(0,98,255,0.2)' }}
              >
                <Printer size={18} /> Cetak Laporan Pilihan
              </button>
            </div>

            <div className="no-print" style={{ display: 'flex', overflowX: 'auto', background: '#ffffff', padding: '0.4rem', borderRadius: '12px', border: '1px solid #e2e8f0', gap: '0.25rem' }}>
              {[
                { id: 'profil', label: 'Maklumat Peribadi', icon: FileText },
                ...(selectedUser.role === 'Pelajar' ? [{ id: 'waris', label: 'Maklumat Waris', icon: Users }] : []),
                ...(selectedUser.role === 'Pelajar' ? [{ id: 'hafazan', label: 'Laporan Hafazan', icon: BookOpen }] : []),
                ...(selectedUser.role !== 'Waris' ? [{ id: 'kehadiran', label: 'Rekod Kehadiran', icon: Calendar }] : []),
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  style={{
                    flex: 1, minWidth: 'max-content', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '0.75rem 1rem', 
                    borderRadius: '8px', border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: '0.85rem',
                    background: activeTab === tab.id ? '#eff6ff' : 'transparent',
                    color: activeTab === tab.id ? '#0062ff' : '#64748b',
                  }}
                >
                  <tab.icon size={16} /> {tab.label}
                </button>
              ))}
            </div>

            <div className="print-area">
              
              <div style={{ display: 'none', textAlign: 'center', borderBottom: '2px solid #0f172a', paddingBottom: '1.5rem', marginBottom: '2rem' }} className="print:block">
                <h1 style={{ fontSize: '1.5rem', fontWeight: 900, textTransform: 'uppercase', margin: 0 }}>Laporan Komprehensif Profil</h1>
                <p style={{ color: '#475569', margin: '0.5rem 0 1rem 0', fontWeight: 400 }}>Sistem Pengurusan Tahfiz Smart Huffaz</p>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '2rem', fontSize: '0.9rem' }}>
                  <span><strong style={{ fontWeight: 700 }}>Nama:</strong> <span style={{ fontWeight: 400 }}>{selectedUser.name}</span></span>
                  <span><strong style={{ fontWeight: 700 }}>ID:</strong> <span style={{ fontWeight: 400 }}>{selectedUser.id.substring(0,8)}</span></span>
                  <span><strong style={{ fontWeight: 700 }}>Peranan:</strong> <span style={{ fontWeight: 400 }}>{selectedUser.role}</span></span>
                </div>
              </div>

              <div 
                className={!printOptions.profil ? 'print:hidden' : 'print-section'}
                style={{ display: activeTab === 'profil' ? 'block' : 'none', background: '#ffffff', padding: '2rem', borderRadius: '16px', border: '1px solid #e2e8f0', marginBottom: '1.5rem' }}
              >
                <h2 style={{ margin: '0 0 1.5rem 0', fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                  <UserCircle color="#0062ff" /> Maklumat Peribadi & Pendaftaran
                </h2>
                
                <div style={{ display: 'flex', gap: '2.5rem', flexWrap: 'wrap' }}>
                  <div style={{ width: '130px', height: '130px', background: '#f8fafc', borderRadius: '16px', border: '2px dashed #cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <UserCircle size={56} color="#94a3b8" />
                  </div>
                  <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
                    <div><span style={labelStyle}>Nama Penuh</span><p style={valueStyle}>{selectedUser.name}</p></div>
                    <div><span style={labelStyle}>No. Kad Pengenalan</span><p style={valueStyle}>{selectedUser.ic}</p></div>
                    <div><span style={labelStyle}>Jantina</span><p style={valueStyle}>{selectedUser.jantina}</p></div>
                    <div><span style={labelStyle}>Tarikh Lahir</span><p style={valueStyle}>{selectedUser.tarikhLahir}</p></div>
                    
                    <div><span style={labelStyle}>No. Telefon</span><p style={valueStyle}>{selectedUser.phone}</p></div>
                    <div><span style={labelStyle}>Alamat Emel</span><p style={valueStyle}>{selectedUser.email}</p></div>
                    <div><span style={labelStyle}>Tarikh Daftar Masuk</span><p style={valueStyle}>{selectedUser.tarikhDaftar}</p></div>
                    <div><span style={labelStyle}>Status Akaun</span><p style={{ ...valueStyle, color: '#059669' }}>{selectedUser.status}</p></div>
                    
                    {/* TAMBAHAN KHAS UNTUK WARIS: JUMLAH ANAK */}
                    {selectedUser.role === 'Waris' && (
                      <>
                        <div style={{ gridColumn: '1 / -1', borderTop: '1px dashed #e2e8f0', paddingTop: '1.5rem' }}></div>
                        <div><span style={labelStyle}>Jumlah Anak (Tanggungan)</span><p style={{ ...valueStyle, color: '#0062ff', fontWeight: 700 }}>{jumlahAnak} Orang</p></div>
                        <div style={{ gridColumn: '1 / -1' }}><span style={labelStyle}>Senarai Nama Anak</span><p style={valueStyle}>{namaAnak}</p></div>
                      </>
                    )}

                    <div style={{ gridColumn: '1 / -1' }}><span style={labelStyle}>Alamat Surat Menyurat Penuh</span><p style={valueStyle}>{selectedUser.alamat}</p></div>
                  </div>
                </div>
              </div>

              {selectedUser.role === 'Pelajar' && (
                <div 
                  className={!printOptions.waris ? 'print:hidden' : 'print-section'}
                  style={{ display: activeTab === 'waris' ? 'block' : 'none', background: '#ffffff', padding: '2rem', borderRadius: '16px', border: '1px solid #e2e8f0', marginBottom: '1.5rem' }}
                >
                  <h2 style={{ margin: '0 0 1.5rem 0', fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                    <Users color="#059669" /> Maklumat Ibu Bapa / Penjaga
                  </h2>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
                    
                    <div style={{ background: '#f8fafc', padding: '1.5rem', borderRadius: '12px', border: '1px solid #f1f5f9' }}>
                      <h3 style={{ margin: '0 0 1rem 0', fontSize: '0.85rem', fontWeight: 700, background: '#dcfce7', color: '#166534', display: 'inline-block', padding: '0.25rem 0.75rem', borderRadius: '6px' }}>Waris Utama (Pertama)</h3>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem' }}>
                        <div style={{ gridColumn: '1 / -1' }}><span style={labelStyle}>Nama Penuh</span><p style={valueStyle}>{userWaris.utama?.name || userWaris.utama?.full_name || 'Tiada Rekod'}</p></div>
                        <div><span style={labelStyle}>Hubungan</span><p style={valueStyle}>{userWaris.utama?.relation || 'Bapa/Ibu'}</p></div>
                        <div><span style={labelStyle}>No. Telefon</span><p style={valueStyle}>{userWaris.utama?.phone || '-'}</p></div>
                        <div><span style={labelStyle}>Pekerjaan</span><p style={valueStyle}>{userWaris.utama?.occupation || '-'}</p></div>
                        <div><span style={labelStyle}>Pendapatan Kasar</span><p style={valueStyle}>{userWaris.utama?.income || '-'}</p></div>
                      </div>
                    </div>

                    <div style={{ background: '#f8fafc', padding: '1.5rem', borderRadius: '12px', border: '1px solid #f1f5f9' }}>
                      <h3 style={{ margin: '0 0 1rem 0', fontSize: '0.85rem', fontWeight: 700, background: '#fee2e2', color: '#991b1b', display: 'inline-block', padding: '0.25rem 0.75rem', borderRadius: '6px' }}>Waris Kedua (Pilihan)</h3>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem' }}>
                        <div style={{ gridColumn: '1 / -1' }}><span style={labelStyle}>Nama Penuh</span><p style={valueStyle}>{userWaris.kedua?.name || userWaris.kedua?.full_name || 'Tiada Rekod'}</p></div>
                        <div><span style={labelStyle}>Hubungan</span><p style={valueStyle}>{userWaris.kedua?.relation || '-'}</p></div>
                        <div><span style={labelStyle}>No. Telefon</span><p style={valueStyle}>{userWaris.kedua?.phone || '-'}</p></div>
                        <div><span style={labelStyle}>Pekerjaan</span><p style={valueStyle}>{userWaris.kedua?.occupation || '-'}</p></div>
                        <div><span style={labelStyle}>Pendapatan Kasar</span><p style={valueStyle}>{userWaris.kedua?.income || '-'}</p></div>
                      </div>
                    </div>

                  </div>
                </div>
              )}

              {selectedUser.role === 'Pelajar' && (
                <div 
                  className={!printOptions.hafazan ? 'print:hidden' : 'print-section'}
                  style={{ display: activeTab === 'hafazan' ? 'block' : 'none', background: '#ffffff', padding: '2rem', borderRadius: '16px', border: '1px solid #e2e8f0', marginBottom: '1.5rem' }}
                >
                  {/* BAHAGIAN BAHARU: HAFAZAN TERDAHULU */}
                  <h2 style={{ margin: '0 0 1.5rem 0', fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                    <Archive color="#64748b" /> Hafazan Terdahulu (Rekod Sesi Lepas)
                  </h2>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '2.5rem' }}>
                    <div style={{ padding: '1rem', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Jumlah Juzuk Keseluruhan</span>
                      <p style={{ margin: '0.25rem 0 0 0', fontSize: '1.25rem', fontWeight: 700, color: '#0f172a' }}>{hafazanTerdahuluInfo.jumlahJuzuk} Juzuk</p>
                    </div>
                    <div style={{ padding: '1rem', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Prestasi Keseluruhan</span>
                      <p style={{ margin: '0.25rem 0 0 0', fontSize: '1.25rem', fontWeight: 700, color: '#0f172a' }}>{hafazanTerdahuluInfo.prestasi}</p>
                    </div>
                    <div style={{ padding: '1rem', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Surah Terakhir Sesi Lepas</span>
                      <p style={{ margin: '0.25rem 0 0 0', fontSize: '1.25rem', fontWeight: 700, color: '#0f172a' }}>{hafazanTerdahuluInfo.surahTerakhir}</p>
                    </div>
                  </div>

                  {/* PRESTASI HAFAZAN TERKINI */}
                  <h2 style={{ margin: '0 0 1.5rem 0', fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                    <BookOpen color="#0062ff" /> Prestasi Hafazan Terkini (Sesi Semasa)
                  </h2>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
                    <div style={{ padding: '1rem', background: '#eff6ff', borderRadius: '12px', border: '1px solid #bfdbfe' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#2563eb', textTransform: 'uppercase' }}>Surah / Juzuk Semasa</span>
                      <p style={{ margin: '0.25rem 0 0 0', fontSize: '1.5rem', fontWeight: 400, color: '#0f172a' }}>
                        {userHafazan.length > 0 
                          ? (isNaN(Number(userHafazan[0].juzuk)) ? `Surah ${userHafazan[0].juzuk}` : `Juz ${userHafazan[0].juzuk}`) 
                          : 'Tiada Rekod'
                        }
                      </p>
                    </div>
                    <div style={{ padding: '1rem', background: '#fef3c7', borderRadius: '12px', border: '1px solid #fde68a' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#d97706', textTransform: 'uppercase' }}>Muka Surat Terkini</span>
                      <p style={{ margin: '0.25rem 0 0 0', fontSize: '1.5rem', fontWeight: 400, color: '#0f172a' }}>{userHafazan.length > 0 ? `Hal. ${userHafazan[0].halaman}` : '-'}</p>
                    </div>
                  </div>

                  <h3 style={{ margin: '0 0 1rem 0', fontSize: '0.9rem', fontWeight: 700, color: '#0f172a' }}>Sejarah Tasmik (Terkini)</h3>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', color: '#64748b', textTransform: 'uppercase' }}>
                        <th style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #e2e8f0', fontWeight: 700 }}>Tarikh</th>
                        <th style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #e2e8f0', fontWeight: 700 }}>Surah / Juz & Halaman</th>
                        <th style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #e2e8f0', fontWeight: 700 }}>Gred</th>
                      </tr>
                    </thead>
                    <tbody>
                      {userHafazan.length > 0 ? userHafazan.map((item, idx) => (
                        <tr key={idx}>
                          <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #f1f5f9', color: '#475569', fontWeight: 400 }}>{item.tarikh}</td>
                          <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #f1f5f9', color: '#0f172a', fontWeight: 400 }}>
                            {isNaN(Number(item.juzuk)) ? 'Surah' : 'Juz'} {item.juzuk} (Hal {item.halaman})
                          </td>
                          <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #f1f5f9', fontWeight: 400 }}>
                            <span style={{ background: item.gred.includes('Mumtaz') ? '#dcfce7' : '#fef3c7', color: item.gred.includes('Mumtaz') ? '#166534' : '#b45309', padding: '0.25rem 0.5rem', borderRadius: '6px' }}>{item.gred}</span>
                          </td>
                        </tr>
                      )) : (
                        <tr><td colSpan={3} style={{ padding: '1rem', textAlign: 'center', color: '#94a3b8' }}>Tiada rekod penilaian hafazan setakat ini.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* REKOD KEHADIRAN (Hanya dipaparkan jika BUKAN Waris) */}
              {selectedUser.role !== 'Waris' && (
                <div 
                  className={!printOptions.kehadiran ? 'print:hidden' : 'print-section'}
                  style={{ display: activeTab === 'kehadiran' ? 'block' : 'none', background: '#ffffff', padding: '2rem', borderRadius: '16px', border: '1px solid #e2e8f0' }}
                >
                  <h2 style={{ margin: '0 0 1.5rem 0', fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                    <Calendar color="#7c3aed" /> Rekod Kehadiran Sesi
                  </h2>
                  
                  <div style={{ display: 'flex', gap: '2rem', padding: '1.5rem', background: '#f8fafc', borderRadius: '12px', border: '1px solid #f1f5f9', marginBottom: '2rem' }}>
                    <div><p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b', fontWeight: 700 }}>Hadir</p><p style={{ margin: '0.25rem 0 0 0', fontSize: '1.5rem', fontWeight: 400, color: '#059669' }}>{peratusHadir}%</p></div>
                    <div style={{ width: '1px', background: '#e2e8f0' }}></div>
                    <div><p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b', fontWeight: 700 }}>Tidak Hadir</p><p style={{ margin: '0.25rem 0 0 0', fontSize: '1.5rem', fontWeight: 400, color: '#ef4444' }}>{jumlahTidakHadir} Kali</p></div>
                  </div>

                  <h3 style={{ margin: '0 0 1rem 0', fontSize: '0.9rem', fontWeight: 700, color: '#0f172a' }}>Butiran Kehadiran Harian</h3>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', color: '#64748b', textTransform: 'uppercase' }}>
                        <th style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #e2e8f0', fontWeight: 700 }}>Tahun</th>
                        <th style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #e2e8f0', fontWeight: 700 }}>Bulan</th>
                        <th style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #e2e8f0', fontWeight: 700 }}>Minggu</th>
                        <th style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #e2e8f0', fontWeight: 700 }}>Tarikh</th>
                        <th style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #e2e8f0', fontWeight: 700 }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {userKehadiran.length > 0 ? userKehadiran.map((item, idx) => (
                        <tr key={idx}>
                          <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #f1f5f9', fontWeight: 400, color: '#0f172a' }}>{item.tahun}</td>
                          <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #f1f5f9', fontWeight: 400, color: '#0f172a' }}>{item.bulan}</td>
                          <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #f1f5f9', fontWeight: 400, color: '#0f172a' }}>{item.minggu}</td>
                          <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #f1f5f9', fontWeight: 400, color: '#0f172a' }}>{item.tarikh}</td>
                          <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #f1f5f9', fontWeight: 400 }}>
                            <span style={{ 
                              background: item.status.toLowerCase().includes('hadir') && !item.status.toLowerCase().includes('tidak') ? '#dcfce7' : '#fee2e2', 
                              color: item.status.toLowerCase().includes('hadir') && !item.status.toLowerCase().includes('tidak') ? '#166534' : '#991b1b', 
                              padding: '0.25rem 0.5rem', borderRadius: '6px', fontSize: '0.75rem' 
                            }}>
                              {item.status}
                            </span>
                          </td>
                        </tr>
                      )) : (
                        <tr><td colSpan={5} style={{ padding: '1rem', textAlign: 'center', color: '#94a3b8' }}>Tiada log kehadiran direkodkan.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

            </div>
          </div>
        )}
      </div>

      {/* MODAL PILIHAN CETAKAN */}
      {showPrintModal && (
        <div className="no-print" style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: '#ffffff', borderRadius: '16px', width: '100%', maxWidth: '400px', overflow: 'hidden', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)' }}>
            <div style={{ padding: '1.5rem', borderBottom: '1px solid #f1f5f9' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Printer color="#0062ff"/> Konfigurasi Cetakan</h3>
            </div>
            
            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={printOptions.profil} onChange={(e) => setPrintOptions({...printOptions, profil: e.target.checked})} style={{ width: '18px', height: '18px' }} />
                <span style={{ fontWeight: 600, fontSize: '0.9rem', color: '#334155' }}>Maklumat Peribadi Profil</span>
              </label>
              {selectedUser?.role === 'Pelajar' && (
                <>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}>
                    <input type="checkbox" checked={printOptions.waris} onChange={(e) => setPrintOptions({...printOptions, waris: e.target.checked})} style={{ width: '18px', height: '18px' }} />
                    <span style={{ fontWeight: 600, fontSize: '0.9rem', color: '#334155' }}>Maklumat Waris / Penjaga</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}>
                    <input type="checkbox" checked={printOptions.hafazan} onChange={(e) => setPrintOptions({...printOptions, hafazan: e.target.checked})} style={{ width: '18px', height: '18px' }} />
                    <span style={{ fontWeight: 600, fontSize: '0.9rem', color: '#334155' }}>Laporan Hafazan & Prestasi</span>
                  </label>
                </>
              )}
              {selectedUser?.role !== 'Waris' && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}>
                  <input type="checkbox" checked={printOptions.kehadiran} onChange={(e) => setPrintOptions({...printOptions, kehadiran: e.target.checked})} style={{ width: '18px', height: '18px' }} />
                  <span style={{ fontWeight: 600, fontSize: '0.9rem', color: '#334155' }}>Rekod Kehadiran Sesi</span>
                </label>
              )}
            </div>

            <div style={{ padding: '1.25rem', background: '#f8fafc', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button onClick={() => setShowPrintModal(false)} style={{ padding: '0.5rem 1rem', background: 'transparent', border: 'none', fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>Batal</button>
              <button onClick={handlePrint} style={{ padding: '0.5rem 1.25rem', background: '#0062ff', color: '#ffffff', border: 'none', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}>Teruskan Cetak</button>
            </div>
          </div>
        </div>
      )}
    </DashboardAdminLayout>
  );
}