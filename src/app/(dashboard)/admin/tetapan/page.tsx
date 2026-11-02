'use client';

import React, { useState, useEffect, useRef } from 'react';
import DashboardAdminLayout from '@/components/dashboard/DashboardAdminLayout';
import { supabase } from '@/lib/supabase';
import { 
  Settings, Building2, GraduationCap, Database, 
  Save, UploadCloud, AlertTriangle, CheckCircle2,
  UserCircle, Camera, Loader2, Plus, Trash2, X, Power, CalendarDays, Key, Award
} from 'lucide-react';

interface SystemSettings {
  id?: string;
  instName: string; instRegNo: string; instMotto: string;
  instAddress: string; instPhone: string; instEmail: string; instLogoUrl: string;
  academicSession: string; semester: string; passingMark: number;
  maintenanceMode: boolean; autoNotification: boolean;
  availableSessions: string[];
  availableSemesters: string[];
  // Parameter Gred Dinamik
  minMumtaz: number;
  minJjiddan: number;
  minJayyid: number;
  minMaqbul: number;
}

interface AdminProfile {
  id?: string;
  name: string; email: string; avatarUrl: string; password?: string;
}

interface AcademicSessionData {
  id: string;
  name: string;
  is_active: boolean;
  status: string;
  registration_open: boolean;
}

export default function AdminTetapanPage() {
  const [mounted, setMounted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  
  const [activeTab, setActiveTab] = useState<'profil' | 'akademik' | 'sistem' | 'admin'>('profil');
  
  const logoInputRef = useRef<HTMLInputElement>(null);
  const adminAvatarRef = useRef<HTMLInputElement>(null);

  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  
  // MODAL URUS SENARAI
  const [showSessionModal, setShowSessionModal] = useState(false);
  const [showSemesterModal, setShowSemesterModal] = useState(false);
  const [newItemText, setNewItemText] = useState('');
  
  // STATE KHAS UNTUK SESI (DARI JADUAL academic_sessions)
  const [dbSessions, setDbSessions] = useState<AcademicSessionData[]>([]);
  const [activeSessionName, setActiveSessionName] = useState<string>('');
  const [isSettingActive, setIsSettingActive] = useState<string | null>(null);

  // Fallback sekiranya DB kosong
  const defaultSettings: SystemSettings = {
    instName: 'Maahad Tahfiz HuffazPro', instRegNo: 'MTH-2020-8819', instMotto: 'Pusat Kecemerlangan Hafazan Interaktif',
    instAddress: 'No 12, Jalan Tasmik Utama, Pusat Bandar Shah Alam, 40000 Selangor', instPhone: '+60 3-5512 3456', instEmail: 'admin@huffazpro.edu.my', instLogoUrl: '',
    academicSession: 'Sesi 2026/2027', semester: 'Semester 1', passingMark: 80, maintenanceMode: false, autoNotification: true,
    availableSessions: [],
    availableSemesters: ['Semester 1', 'Semester 2', 'Cuti Penggal Persekolahan'],
    minMumtaz: 90, minJjiddan: 80, minJayyid: 70, minMaqbul: 50
  };

  const [settings, setSettings] = useState<SystemSettings>(defaultSettings);
  const [adminProfile, setAdminProfile] = useState<AdminProfile>({ name: 'Pentadbir Utama', email: 'admin@huffazpro.edu.my', avatarUrl: '', password: '' });

  useEffect(() => {
    setMounted(true);
    
    const fetchSettingsAndProfile = async () => {
      setIsLoading(true);
      try {
        // 1. Dapatkan profil Admin
        const { data: authData } = await supabase.auth.getUser();
        let adminId = '';
        if (authData?.user) {
          adminId = authData.user.id;
          const { data: profile } = await supabase.from('profiles').select('*').eq('id', adminId).single();
          if (profile) {
            setAdminProfile({
              id: profile.id,
              name: profile.full_name || 'Pentadbir',
              email: profile.email || authData.user.email || '',
              avatarUrl: profile.avatar_url || '',
              password: ''
            });
          }
        }

        // 2. Dapatkan Senarai Sesi Akademik Penuh
        const { data: sessionsData } = await supabase.from('academic_sessions').select('*').order('name', { ascending: false });
        if (sessionsData) {
          setDbSessions(sessionsData);
          const activeS = sessionsData.find(s => s.is_active === true);
          if (activeS) setActiveSessionName(activeS.name);
        }

        // 3. Dapatkan Tetapan Sistem
        const { data: settingsData, error: settingsError } = await supabase.from('settings').select('*').limit(1).maybeSingle();
        
        if (settingsData) {
          setSettings({
            id: settingsData.id,
            instName: settingsData.inst_name || '',
            instRegNo: settingsData.inst_reg_no || '',
            instMotto: settingsData.inst_motto || '',
            instAddress: settingsData.inst_address || '',
            instPhone: settingsData.inst_phone || '',
            instEmail: settingsData.inst_email || '',
            instLogoUrl: settingsData.inst_logo_url || '',
            academicSession: settingsData.academic_session || '',
            semester: settingsData.semester || '',
            passingMark: settingsData.passing_mark || 80,
            maintenanceMode: settingsData.maintenance_mode || false,
            autoNotification: settingsData.auto_notification ?? true,
            availableSessions: settingsData.available_sessions || [],
            availableSemesters: settingsData.available_semesters || [],
            minMumtaz: settingsData.min_mumtaz ?? 90,
            minJjiddan: settingsData.min_jjiddan ?? 80,
            minJayyid: settingsData.min_jayyid ?? 70,
            minMaqbul: settingsData.min_maqbul ?? 50
          });
        } else if (!settingsData && !settingsError) {
          // Wujudkan row tetapan pertama menggunakan default
          const dbSettingsData = {
            inst_name: defaultSettings.instName,
            inst_reg_no: defaultSettings.instRegNo,
            inst_motto: defaultSettings.instMotto,
            inst_address: defaultSettings.instAddress,
            inst_phone: defaultSettings.instPhone,
            inst_email: defaultSettings.instEmail,
            inst_logo_url: defaultSettings.instLogoUrl,
            academic_session: defaultSettings.academicSession,
            semester: defaultSettings.semester,
            passing_mark: defaultSettings.passingMark,
            maintenance_mode: defaultSettings.maintenanceMode,
            auto_notification: defaultSettings.autoNotification,
            available_sessions: defaultSettings.availableSessions,
            available_semesters: defaultSettings.availableSemesters,
            min_mumtaz: defaultSettings.minMumtaz,
            min_jjiddan: defaultSettings.minJjiddan,
            min_jayyid: defaultSettings.minJayyid,
            min_maqbul: defaultSettings.minMaqbul
          };
          const { data: newSetting } = await supabase.from('settings').insert([dbSettingsData]).select().single();
          if (newSetting) {
            setSettings({ ...defaultSettings, id: newSetting.id });
          }
        }
      } catch (error) {
        console.error('Ralat menarik data tetapan:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchSettingsAndProfile();
  }, []);

  const uploadImageToStorage = async (file: File, bucket: string, pathPrefix: string): Promise<string> => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${pathPrefix}-${Date.now()}.${fileExt}`;
    const { error } = await supabase.storage.from(bucket).upload(fileName, file, { upsert: true });
    if (error) throw error;
    const { data: publicUrlData } = supabase.storage.from(bucket).getPublicUrl(fileName);
    return publicUrlData.publicUrl;
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { setToastMessage({ type: 'error', text: 'Saiz logo melebihi 2MB.' }); return; }

    setIsUploadingLogo(true);
    try {
      const publicUrl = await uploadImageToStorage(file, 'logos', 'inst-logo');
      setSettings({ ...settings, instLogoUrl: publicUrl });
      setToastMessage({ type: 'success', text: 'Logo berjaya dimuat naik. Sila klik Simpan.' });
    } catch (error: any) {
      setToastMessage({ type: 'error', text: `Gagal muat naik: ${error.message}` });
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleAdminAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { setToastMessage({ type: 'error', text: 'Saiz avatar melebihi 2MB.' }); return; }

    setIsUploadingAvatar(true);
    try {
      const publicUrl = await uploadImageToStorage(file, 'avatars', 'admin-avatar');
      setAdminProfile({ ...adminProfile, avatarUrl: publicUrl });
      setToastMessage({ type: 'success', text: 'Avatar berjaya dimuat naik. Sila klik Simpan.' });
    } catch (error: any) {
      setToastMessage({ type: 'error', text: `Gagal muat naik: ${error.message}` });
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validasi Gred
    if (settings.minMumtaz <= settings.minJjiddan || settings.minJjiddan <= settings.minJayyid || settings.minJayyid <= settings.minMaqbul) {
      setToastMessage({ type: 'error', text: 'Ralat: Susunan markah minimum gred tidak logik. Pastikan markah Mumtaz > J.Jiddan > Jayyid > Maqbul.' });
      return;
    }

    setIsSubmitting(true);
    try {
      const dbSettingsData = {
        inst_name: settings.instName,
        inst_reg_no: settings.instRegNo,
        inst_motto: settings.instMotto,
        inst_address: settings.instAddress,
        inst_phone: settings.instPhone,
        inst_email: settings.instEmail,
        inst_logo_url: settings.instLogoUrl,
        academic_session: activeSessionName || settings.academicSession,
        semester: settings.semester,
        passing_mark: settings.passingMark,
        maintenance_mode: settings.maintenanceMode,
        auto_notification: settings.autoNotification,
        available_semesters: settings.availableSemesters,
        min_mumtaz: settings.minMumtaz,
        min_jjiddan: settings.minJjiddan,
        min_jayyid: settings.minJayyid,
        min_maqbul: settings.minMaqbul
      };

      if (settings.id) {
        const { error } = await supabase.from('settings').update(dbSettingsData).eq('id', settings.id);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from('settings').insert([dbSettingsData]).select().single();
        if (error) throw error;
        if (data) setSettings({...settings, id: data.id});
      }

      setToastMessage({ type: 'success', text: 'Tetapan sistem berjaya disimpan.' });
      setTimeout(() => setToastMessage(null), 3000);
    } catch (error: any) {
      setToastMessage({ type: 'error', text: `Gagal menyimpan: ${error.message}` });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (adminProfile.id) {
        const { error } = await supabase.from('profiles').update({
          full_name: adminProfile.name,
          avatar_url: adminProfile.avatarUrl
        }).eq('id', adminProfile.id);
        if (error) throw error;
      }

      if (adminProfile.password) {
        if (adminProfile.password.length < 6) throw new Error("Kata laluan mestilah sekurang-kurangnya 6 aksara.");
        const { error } = await supabase.auth.updateUser({ password: adminProfile.password });
        if (error) throw error;
        setAdminProfile({ ...adminProfile, password: '' });
      }
      
      window.dispatchEvent(new Event('avatarUpdated'));
      setToastMessage({ type: 'success', text: 'Profil pentadbir berjaya dikemas kini.' });
      setTimeout(() => setToastMessage(null), 3000);
    } catch (error: any) {
      setToastMessage({ type: 'error', text: `Ralat kemaskini profil: ${error.message}` });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetSystem = async () => {
    if (confirm("AMARAN KERAS: Tindakan ini akan memadam KESEMUA rekod hafazan (evaluations) dan kehadiran (attendance) pelajar. Data profil dikekalkan. Adakah anda pasti?")) {
      const userInput = prompt("Taip 'PADAM SEMUA' untuk meneruskan tindakan berbahaya ini:");
      if (userInput === 'PADAM SEMUA') {
        try {
          await supabase.from('evaluations').delete().neq('id', '0');
          await supabase.from('attendance').delete().neq('id', '0');
          alert("Pangkalan data (Penilaian & Kehadiran) telah dikosongkan. Anda akan dilog keluar untuk muat semula sesi.");
          await supabase.auth.signOut();
          window.location.href = '/';
        } catch (error: any) {
          alert(`Gagal memadam: ${error.message}`);
        }
      } else { 
        alert("Proses pemadaman dibatalkan."); 
      }
    }
  };

  // =========================================================================
  // PENGURUSAN KITARAN HAYAT SESI AKADEMIK (ACTIVE / UPCOMING / ARCHIVED)
  // =========================================================================
  
  const addSessionItem = async () => {
    const sessionName = newItemText.trim();
    if (!sessionName) return;
    
    const exists = dbSessions.some(s => s.name.toLowerCase() === sessionName.toLowerCase());
    if (exists) {
      alert("Nama sesi ini telah wujud!");
      return;
    }

    try {
      // Sesi baharu didaftarkan sebagai "Akan Datang" secara lalai
      const { data, error } = await supabase.from('academic_sessions').insert([{ 
        name: sessionName, 
        is_active: false, 
        status: 'upcoming',
        registration_open: false 
      }]).select().single();
      
      if (error) throw error;
      if (data) {
        setDbSessions(prev => [data, ...prev].sort((a,b) => b.name.localeCompare(a.name)));
        setNewItemText('');

        // TAMPALAN FIX: Sync terus ke jadual 'settings' (available_sessions)
        const updatedAvailableSessions = [...settings.availableSessions, sessionName];
        setSettings(prev => ({ ...prev, availableSessions: updatedAvailableSessions }));
        if (settings.id) {
          await supabase.from('settings').update({ available_sessions: updatedAvailableSessions }).eq('id', settings.id);
        }
      }
    } catch (err: any) {
      alert(`Gagal menambah sesi: ${err.message}`);
    }
  };
  
  const removeSessionItem = async (id: string, name: string, isActive: boolean) => {
    if (isActive) {
      alert("Anda tidak boleh memadam sesi yang sedang AKTIF. Sila aktifkan sesi lain terlebih dahulu.");
      return;
    }
    
    if (confirm(`Pasti memadam ${name}? Ini akan memadamkan sesi dari senarai rujuk sistem.`)) {
      try {
        await supabase.from('academic_sessions').delete().eq('id', id);
        setDbSessions(prev => prev.filter(s => s.id !== id));

        // TAMPALAN FIX: Padam nama dari jadual 'settings' (available_sessions) supaya tidak dicipta semula
        const updatedAvailableSessions = settings.availableSessions.filter(s => s !== name);
        setSettings(prev => ({ ...prev, availableSessions: updatedAvailableSessions }));
        if (settings.id) {
          await supabase.from('settings').update({ available_sessions: updatedAvailableSessions }).eq('id', settings.id);
        }
      } catch(e: any) {
        alert(`Gagal memadam: ${e.message}`);
      }
    }
  };

  const toggleActiveSession = async (id: string, name: string) => {
    if (name === activeSessionName) return; 
    
    if (confirm(`AMARAN TRANSISI: Adakah anda pasti mahu MENGAKTIFKAN ${name} sebagai sesi rasmi semasa?\n\nTindakan ini akan:\n1. Menukar sesi semasa kepada ARKIB.\n2. Menutup pendaftaran bagi sesi baharu ini.\n3. Menjadikannya sesi lalai (default) untuk semua guru.`)) {
      setIsSettingActive(id);
      try {
        // 1. Matikan sesi semasa dan jadikan arkib
        await supabase.from('academic_sessions').update({ 
          is_active: false, 
          status: 'archived',
          registration_open: false // Pastikan pendaftaran ditutup untuk arkib
        }).eq('is_active', true);
        
        // 2. Hidupkan sesi baharu dan tetapkan sebagai aktif
        const { error } = await supabase.from('academic_sessions').update({ 
          is_active: true, 
          status: 'active',
          registration_open: false // Tutup pendaftaran bila sudah aktif rasmi
        }).eq('id', id);
        
        if (error) throw error;
        
        // Refresh local state DB
        const { data: updatedSessions } = await supabase.from('academic_sessions').select('*').order('name', { ascending: false });
        if (updatedSessions) setDbSessions(updatedSessions);
        
        setActiveSessionName(name);
        setSettings({...settings, academicSession: name});
        
        setToastMessage({ type: 'success', text: `${name} berjaya ditetapkan sebagai Sesi Semasa Sistem.` });
        setTimeout(() => setToastMessage(null), 4000);
      } catch (err: any) {
        alert("Gagal menukar sesi aktif: " + err.message);
      } finally {
        setIsSettingActive(null);
      }
    }
  };

  const toggleRegistration = async (id: string, currentStatus: boolean, name: string) => {
    const newStatus = !currentStatus;
    const msg = newStatus ? `Buka pendaftaran online untuk ${name}?` : `Tutup pendaftaran untuk ${name}?`;
    
    if (confirm(msg)) {
      try {
        await supabase.from('academic_sessions').update({ registration_open: newStatus }).eq('id', id);
        setDbSessions(prev => prev.map(s => s.id === id ? { ...s, registration_open: newStatus } : s));
      } catch (error: any) {
        alert(`Gagal menukar status pendaftaran: ${error.message}`);
      }
    }
  };

  // PENGURUSAN SEMESTER
  const addSemesterItem = () => {
    if (newItemText.trim() && !settings.availableSemesters.includes(newItemText.trim())) {
      setSettings({...settings, availableSemesters: [...settings.availableSemesters, newItemText.trim()]});
      setNewItemText('');
    }
  };
  const removeSemesterItem = (item: string) => {
    const updated = settings.availableSemesters.filter(s => s !== item);
    setSettings({...settings, availableSemesters: updated});
    if (settings.semester === item) setSettings({...settings, semester: updated[0] || ''});
  };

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

  return (
    <DashboardAdminLayout>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem', maxWidth: '1000px', margin: '0 auto', position: 'relative', paddingBottom: '3rem' }}>
        
        <div style={{ background: '#ffffff', padding: '1.5rem 2rem', borderRadius: '16px', border: '1px solid #eef2f6', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ margin: '0 0 0.35rem 0', fontSize: '1.4rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <Settings size={26} color="#0062ff" /> Tetapan Institusi
            </h1>
            <p style={{ margin: 0, fontSize: '0.9rem', color: '#64748b' }}>
              Ubah suai maklumat asas, parameter akademik, dan penyelenggaraan sistem Maahad.
            </p>
          </div>
        </div>

        {toastMessage && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', background: toastMessage.type === 'success' ? '#ecfdf5' : '#fef2f2', border: `1px solid ${toastMessage.type === 'success' ? '#a7f3d0' : '#fecaca'}`, padding: '1rem 1.5rem', borderRadius: '12px', color: toastMessage.type === 'success' ? '#065f46' : '#991b1b', fontWeight: 600 }}>
            {toastMessage.type === 'success' ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
            {toastMessage.text}
          </div>
        )}

        <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
          
          <div style={{ background: '#fff', borderRadius: '16px', border: '1px solid #eef2f6', padding: '1rem', width: '250px', flexShrink: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <button onClick={() => {setActiveTab('profil'); setToastMessage(null);}} style={tabButtonStyle(activeTab === 'profil')}><Building2 size={18}/> Profil Institusi</button>
            <button onClick={() => {setActiveTab('akademik'); setToastMessage(null);}} style={tabButtonStyle(activeTab === 'akademik')}><GraduationCap size={18}/> Tetapan Akademik</button>
            <button onClick={() => {setActiveTab('sistem'); setToastMessage(null);}} style={tabButtonStyle(activeTab === 'sistem')}><Database size={18}/> Penyelenggaraan DB</button>
            <hr style={{ borderTop: '1px solid #f1f5f9', margin: '0.5rem 0' }} />
            <button onClick={() => {setActiveTab('admin'); setToastMessage(null);}} style={tabButtonStyle(activeTab === 'admin', true)}><UserCircle size={18}/> Akaun Pentadbir</button>
          </div>

          <div style={{ flex: 1, minWidth: '300px', background: '#fff', borderRadius: '16px', border: '1px solid #eef2f6', overflow: 'hidden' }}>
            
            {activeTab !== 'admin' ? (
              <form onSubmit={handleSaveSettings}>
                {/* TAB 1: PROFIL INSTITUSI */}
                {activeTab === 'profil' && (
                  <div style={{ padding: '2rem' }}>
                    <h2 style={{ margin: '0 0 1.5rem 0', fontSize: '1.2rem', color: '#0f172a', borderBottom: '1px solid #f1f5f9', paddingBottom: '1rem' }}>Maklumat Rasmi Maahad</h2>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', marginBottom: '2rem' }}>
                      <div style={{ width: '80px', height: '80px', borderRadius: '12px', background: '#f8fafc', border: '2px dashed #cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                        {isUploadingLogo ? (
                          <Loader2 className="animate-spin" size={24} color="#0062ff" />
                        ) : settings.instLogoUrl ? (
                          <img src={settings.instLogoUrl} alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                        ) : (
                          <Building2 size={32} color="#94a3b8" />
                        )}
                      </div>
                      <div>
                        <input type="file" ref={logoInputRef} accept="image/png, image/jpeg, image/webp" style={{ display: 'none' }} onChange={handleLogoUpload} />
                        <button type="button" disabled={isUploadingLogo} onClick={() => logoInputRef.current?.click()} style={{ background: '#fff', border: '1px solid #cbd5e1', padding: '0.5rem 1rem', borderRadius: '8px', fontSize: '0.85rem', fontWeight: 700, color: '#0f172a', cursor: isUploadingLogo ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <UploadCloud size={16}/> Muat Naik Logo
                        </button>
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                      <div style={{ gridColumn: '1 / -1' }}><label style={labelStyle}>Nama Institusi / Maahad</label><input type="text" value={settings.instName} onChange={(e) => setSettings({...settings, instName: e.target.value})} style={inputStyle} required /></div>
                      <div><label style={labelStyle}>No. Pendaftaran Organisasi (SSM/JAIS)</label><input type="text" value={settings.instRegNo} onChange={(e) => setSettings({...settings, instRegNo: e.target.value})} style={inputStyle} /></div>
                      <div><label style={labelStyle}>Moto Pendididikan</label><input type="text" value={settings.instMotto} onChange={(e) => setSettings({...settings, instMotto: e.target.value})} style={inputStyle} /></div>
                      <div><label style={labelStyle}>No. Telefon Utama</label><input type="text" value={settings.instPhone} onChange={(e) => setSettings({...settings, instPhone: e.target.value})} style={inputStyle} required /></div>
                      <div><label style={labelStyle}>Alamat E-mel Rasmi</label><input type="email" value={settings.instEmail} onChange={(e) => setSettings({...settings, instEmail: e.target.value})} style={inputStyle} required /></div>
                      <div style={{ gridColumn: '1 / -1' }}><label style={labelStyle}>Alamat Penuh Premis</label><textarea rows={3} value={settings.instAddress} onChange={(e) => setSettings({...settings, instAddress: e.target.value})} style={{...inputStyle, resize: 'vertical'}} required /></div>
                    </div>
                  </div>
                )}

                {/* TAB 2: TETAPAN AKADEMIK & GRED */}
                {activeTab === 'akademik' && (
                  <div style={{ padding: '2rem' }}>
                    <h2 style={{ margin: '0 0 1.5rem 0', fontSize: '1.2rem', color: '#0f172a', borderBottom: '1px solid #f1f5f9', paddingBottom: '1rem' }}>Kalendar & Penilaian Akademik</h2>
                    
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                      
                      {/* URUS SESI SEMASA */}
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end', background: '#eff6ff', padding: '1rem', borderRadius: '12px', border: '1px solid #bfdbfe', gridColumn: '1 / -1' }}>
                        <div style={{ flex: 1 }}>
                          <label style={{...labelStyle, color: '#1e40af'}}>Sesi Pengajian Semasa (Aktif)</label>
                          <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#1e3a8a', padding: '0.5rem 0' }}>
                            {activeSessionName || 'Belum Ditetapkan'}
                          </div>
                          <p style={{ fontSize: '0.75rem', color: '#3b82f6', margin: 0 }}>Sistem menggunakan sesi ini sebagai paparan lalai.</p>
                        </div>
                        <button type="button" onClick={() => {setNewItemText(''); setShowSessionModal(true)}} style={{ padding: '0.75rem 1rem', borderRadius: '8px', border: 'none', background: '#0062ff', color: '#fff', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', boxShadow: '0 4px 6px rgba(0, 98, 255, 0.2)' }}>
                          <Settings size={16}/> Urus Sesi Pengajian
                        </button>
                      </div>

                      {/* URUS SEMESTER */}
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end', padding: '1rem', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                        <div style={{ flex: 1 }}>
                          <label style={labelStyle}>Semester Aktif</label>
                          <select value={settings.semester} onChange={(e) => setSettings({...settings, semester: e.target.value})} style={{...inputStyle, cursor: 'pointer', background: '#f8fafc', padding: '0.5rem 0.8rem'}}>
                            {settings.availableSemesters.length === 0 && <option value="">Sila tambah semester</option>}
                            {settings.availableSemesters.map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </div>
                        <button type="button" onClick={() => {setNewItemText(''); setShowSemesterModal(true)}} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer' }} title="Urus Senarai Semester"><Settings size={18} color="#475569"/></button>
                      </div>

                      {/* MARKAH LULUS MINIMUM KESELURUHAN (SLIDER) */}
                      <div style={{ background: '#f8fafc', padding: '1.25rem', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                        <label style={labelStyle}>Markah Lulus Minimum Keseluruhan</label>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                          <input type="range" min="40" max="90" value={settings.passingMark} onChange={(e) => setSettings({...settings, passingMark: Number(e.target.value)})} style={{ flex: 1, accentColor: '#0062ff' }} />
                          <span style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0062ff', width: '50px', textAlign: 'right' }}>{settings.passingMark}%</span>
                        </div>
                      </div>

                      {/* =========================================================
                          SEKSYEN BAHARU: JULAT GRED DINAMIK
                      ========================================================= */}
                      <div style={{ gridColumn: '1 / -1', background: '#ffffff', padding: '1.5rem', borderRadius: '12px', border: '1px solid #cbd5e1', marginTop: '0.5rem' }}>
                        <h4 style={{ margin: '0 0 1rem 0', fontSize: '1rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <Award size={18} color="#059669" /> Penetapan Julat Gred Tasmik Dinamik
                        </h4>
                        <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0 0 1.25rem 0', lineHeight: 1.5 }}>
                          Sistem akan memaparkan gred secara automatik di skrin guru berdasarkan julat markah minimum di bawah. Pastikan susunan logik (Mumtaz &gt; Jayyid Jiddan &gt; Jayyid &gt; Maqbul). Rasib dikira automatik jika kurang dari Maqbul.
                        </p>
                        
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '1rem' }}>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#059669', marginBottom: '0.4rem' }}>Mumtaz (Min %)</label>
                            <input type="number" min="80" max="100" value={settings.minMumtaz} onChange={(e) => setSettings({...settings, minMumtaz: Number(e.target.value)})} style={{ ...inputStyle, border: '1px solid #34d399', background: '#ecfdf5', color: '#065f46', fontWeight: 800 }} />
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#0284c7', marginBottom: '0.4rem' }}>Jayyid Jiddan (Min %)</label>
                            <input type="number" min="70" max="95" value={settings.minJjiddan} onChange={(e) => setSettings({...settings, minJjiddan: Number(e.target.value)})} style={{ ...inputStyle, border: '1px solid #7dd3fc', background: '#f0f9ff', color: '#0369a1', fontWeight: 800 }} />
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#d97706', marginBottom: '0.4rem' }}>Jayyid (Min %)</label>
                            <input type="number" min="50" max="85" value={settings.minJayyid} onChange={(e) => setSettings({...settings, minJayyid: Number(e.target.value)})} style={{ ...inputStyle, border: '1px solid #fcd34d', background: '#fffbeb', color: '#b45309', fontWeight: 800 }} />
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#7c3aed', marginBottom: '0.4rem' }}>Maqbul (Min %)</label>
                            <input type="number" min="30" max="75" value={settings.minMaqbul} onChange={(e) => setSettings({...settings, minMaqbul: Number(e.target.value)})} style={{ ...inputStyle, border: '1px solid #c4b5fd', background: '#f5f3ff', color: '#6d28d9', fontWeight: 800 }} />
                          </div>
                        </div>
                      </div>

                    </div>
                  </div>
                )}

                {/* TAB 3: SISTEM */}
                {activeTab === 'sistem' && (
                  <div style={{ padding: '2rem' }}>
                    <h2 style={{ margin: '0 0 1.5rem 0', fontSize: '1.2rem', color: '#0f172a', borderBottom: '1px solid #f1f5f9', paddingBottom: '1rem' }}>Kawalan Pangkalan Data</h2>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                      <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#f8fafc', padding: '1.25rem', borderRadius: '12px', border: '1px solid #e2e8f0', cursor: 'pointer' }}>
                        <div><h4 style={{ margin: '0 0 0.2rem 0', color: '#0f172a', fontSize: '0.95rem' }}>Notifikasi Automatik</h4></div>
                        <input type="checkbox" checked={settings.autoNotification} onChange={(e) => setSettings({...settings, autoNotification: e.target.checked})} style={{ width: '20px', height: '20px', accentColor: '#0062ff' }} />
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: settings.maintenanceMode ? '#fef2f2' : '#f8fafc', padding: '1.25rem', borderRadius: '12px', border: `1px solid ${settings.maintenanceMode ? '#fecaca' : '#e2e8f0'}`, cursor: 'pointer' }}>
                        <div><h4 style={{ margin: '0 0 0.2rem 0', color: settings.maintenanceMode ? '#991b1b' : '#0f172a', fontSize: '0.95rem' }}>Mod Penyelenggaraan Sistem (Maintenance)</h4></div>
                        <input type="checkbox" checked={settings.maintenanceMode} onChange={(e) => setSettings({...settings, maintenanceMode: e.target.checked})} style={{ width: '20px', height: '20px', accentColor: '#dc2626' }} />
                      </label>
                      <hr style={{ border: 'none', borderTop: '1px solid #f1f5f9', margin: '1rem 0' }} />
                      <div>
                        <h4 style={{ margin: '0 0 0.5rem 0', color: '#0f172a', fontSize: '0.95rem' }}>Kecemasan: Set Semula Pangkalan Data</h4>
                        <button type="button" onClick={handleResetSystem} style={{ background: '#fff', border: '1px solid #fecaca', color: '#dc2626', padding: '0.75rem 1.5rem', borderRadius: '8px', fontSize: '0.85rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <AlertTriangle size={16} /> Padam Data (Evals & Att)
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                
                {/* BUTANG SIMPAN KESELURUHAN TAB KECUALI AKAUN */}
                <div style={{ padding: '1.25rem 2rem', background: '#f8fafc', borderTop: '1px solid #eef2f6', display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" disabled={isSubmitting} style={{ background: '#0062ff', color: '#fff', border: 'none', padding: '0.75rem 1.5rem', borderRadius: '8px', fontSize: '0.9rem', fontWeight: 700, cursor: isSubmitting ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: isSubmitting ? 0.7 : 1 }}>
                    {isSubmitting ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />} 
                    Simpan Perubahan Tetapan
                  </button>
                </div>
              </form>
            ) : (
              
              /* TAB 4: AKAUN ADMIN */
              <form onSubmit={handleSaveAdmin}>
                <div style={{ padding: '2rem' }}>
                  <h2 style={{ margin: '0 0 1.5rem 0', fontSize: '1.2rem', color: '#0f172a', borderBottom: '1px solid #f1f5f9', paddingBottom: '1rem' }}>Profil & Kata Laluan Pentadbir</h2>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', marginBottom: '2rem' }}>
                    <div style={{ position: 'relative', width: '90px', height: '90px', margin: '0' }}>
                      <div style={{ width: '100%', height: '100%', borderRadius: '50%', background: '#f5f3ff', color: '#7c3aed', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2.5rem', fontWeight: 800, overflow: 'hidden', border: '2px solid #e2e8f0' }}>
                        {isUploadingAvatar ? (
                          <Loader2 className="animate-spin" size={24} color="#7c3aed" />
                        ) : adminProfile.avatarUrl ? (
                          <img src={adminProfile.avatarUrl} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : (
                          adminProfile.name.charAt(0)
                        )}
                      </div>
                      <div onClick={() => !isUploadingAvatar && adminAvatarRef.current?.click()} style={{ position: 'absolute', bottom: '-2px', right: '-2px', background: '#0062ff', color: '#fff', borderRadius: '50%', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: isUploadingAvatar ? 'not-allowed' : 'pointer', border: '2px solid #fff', boxShadow: '0 2px 4px rgba(0,0,0,0.15)' }}>
                        <Camera size={14} />
                      </div>
                      <input type="file" ref={adminAvatarRef} accept="image/png, image/jpeg, image/webp" style={{ display: 'none' }} onChange={handleAdminAvatarUpload} />
                    </div>
                    <div>
                      <p style={{ margin: '0 0 0.2rem 0', fontWeight: 700, color: '#0f172a' }}>Gambar Profil (Avatar)</p>
                      <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b' }}>Klik ikon kamera untuk menukar gambar rasmi anda (Maks 2MB).</p>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                    <div>
                      <label style={labelStyle}>Nama Pentadbir</label>
                      <input type="text" value={adminProfile.name} onChange={(e) => setAdminProfile({...adminProfile, name: e.target.value})} style={inputStyle} required />
                    </div>
                    <div>
                      <label style={labelStyle}>E-mel Log Masuk (Tidak boleh ditukar)</label>
                      <input type="email" value={adminProfile.email} disabled style={{...inputStyle, background: '#f1f5f9'}} />
                    </div>
                    <div style={{ gridColumn: '1 / -1', background: '#f8fafc', padding: '1.5rem', borderRadius: '12px', border: '1px solid #e2e8f0', marginTop: '1rem' }}>
                      <h4 style={{ margin: '0 0 1rem 0', fontSize: '0.95rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Key size={16}/> Kemaskini Keselamatan (Security)</h4>
                      <div>
                        <label style={labelStyle}>Kata Laluan Baharu (Biarkan kosong jika tidak mahu tukar)</label>
                        <input type="password" placeholder="Masukkan kata laluan baharu..." value={adminProfile.password} onChange={(e) => setAdminProfile({...adminProfile, password: e.target.value})} style={inputStyle} />
                      </div>
                    </div>
                  </div>
                </div>
                
                <div style={{ padding: '1.25rem 2rem', background: '#f8fafc', borderTop: '1px solid #eef2f6', display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" disabled={isSubmitting} style={{ background: '#0f172a', color: '#fff', border: 'none', padding: '0.75rem 1.5rem', borderRadius: '8px', fontSize: '0.9rem', fontWeight: 700, cursor: isSubmitting ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: isSubmitting ? 0.7 : 1 }}>
                    {isSubmitting ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />} 
                    Simpan Profil Akaun
                  </button>
                </div>
              </form>
            )}

          </div>
        </div>

        {/* MODAL PENGURUSAN KITARAN HAYAT SESI PENGAJIAN */}
        {showSessionModal && (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15, 23, 42, 0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(4px)', padding: '1.25rem' }}>
            <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', width: '100%', maxWidth: '600px', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', display: 'flex', flexDirection: 'column', maxHeight: '90vh' }}>
              <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc' }}>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <CalendarDays size={18} color="#0062ff"/> Urus Kitaran Hayat Sesi
                </h3>
                <button type="button" onClick={() => setShowSessionModal(false)} style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', padding: '0.4rem', borderRadius: '50%' }}><X size={18} /></button>
              </div>
              
              <div style={{ padding: '1.5rem', overflowY: 'auto' }}>
                
                {/* Ruang Tambah Sesi Baharu */}
                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '2rem' }}>
                  <input type="text" placeholder="Tambah Sesi Baru (Cth: Sesi 2028/2029)..." value={newItemText} onChange={(e) => setNewItemText(e.target.value)} style={{ flex: 1, padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.9rem', outline: 'none' }} />
                  <button onClick={addSessionItem} type="button" style={{ background: '#0062ff', color: '#fff', border: 'none', padding: '0 1.25rem', borderRadius: '8px', cursor: 'pointer', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Plus size={16}/> Cipta Sesi
                  </button>
                </div>
                
                {/* Senarai DB Sesi */}
                <h4 style={{ margin: '0 0 0.75rem 0', fontSize: '0.85rem', color: '#475569', fontWeight: 700 }}>Senarai Sesi & Status Pendaftaran</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {dbSessions.length === 0 ? <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem' }}>Tiada data sesi.</p> : null}
                  
                  {/* Render setiap sesi dengan UI khusus mengikut status */}
                  {dbSessions.map((s) => {
                    const isCurrentActive = s.is_active;
                    const isUpcoming = !s.is_active && s.status === 'upcoming';
                    
                    return (
                      <div key={s.id} style={{ 
                        display: 'flex', flexDirection: 'column', 
                        background: isCurrentActive ? '#f0fdf4' : isUpcoming ? '#f0f9ff' : '#f8fafc', 
                        padding: '1rem', 
                        border: `1px solid ${isCurrentActive ? '#86efac' : isUpcoming ? '#bae6fd' : '#e2e8f0'}`, 
                        borderRadius: '10px' 
                      }}>
                        
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <div style={{ fontSize: '1rem', color: '#0f172a', fontWeight: 800 }}>{s.name}</div>
                            <div style={{ fontSize: '0.75rem', fontWeight: 800, marginTop: '4px', 
                              color: isCurrentActive ? '#15803d' : isUpcoming ? '#0369a1' : '#64748b' 
                            }}>
                              {isCurrentActive ? 'AKTIF SEMASA' : isUpcoming ? 'AKAN DATANG' : 'ARKIB READ-ONLY'}
                            </div>
                          </div>
                          
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            {!isCurrentActive && (
                              <button 
                                onClick={() => toggleActiveSession(s.id, s.name)} 
                                disabled={isSettingActive !== null}
                                title="Jadikan sebagai Sesi Aktif Semasa"
                                type="button" 
                                style={{ background: '#fff', border: `1px solid ${isUpcoming ? '#bae6fd' : '#cbd5e1'}`, color: '#0f172a', padding: '0.45rem 0.75rem', borderRadius: '6px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}
                              >
                                {isSettingActive === s.id ? <Loader2 className="animate-spin" size={14}/> : <Power size={14}/>} 
                                Aktifkan Sesi Ini
                              </button>
                            )}
                            
                            {!isCurrentActive && (
                              <button onClick={() => removeSessionItem(s.id, s.name, s.is_active)} type="button" style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', cursor: 'pointer', padding: '0.45rem', borderRadius: '6px' }} title="Padam Sesi"><Trash2 size={16}/></button>
                            )}
                          </div>
                        </div>

                        {/* Bahagian Bawah: Kawalan Pendaftaran (Hanya untuk Sesi Akan Datang) */}
                        {isUpcoming && (
                          <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: `1px dashed #bae6fd`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#0369a1' }}>Status Pendaftaran Online:</span>
                            <button 
                              type="button"
                              onClick={() => toggleRegistration(s.id, s.registration_open, s.name)} 
                              style={{ 
                                background: s.registration_open ? '#10b981' : '#f1f5f9', 
                                color: s.registration_open ? '#fff' : '#64748b', 
                                border: s.registration_open ? 'none' : '1px solid #cbd5e1', 
                                padding: '0.35rem 0.75rem', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer', transition: 'all 0.2s', boxShadow: s.registration_open ? '0 2px 4px rgba(16, 185, 129, 0.2)' : 'none' 
                              }}
                            >
                               {s.registration_open ? 'DIBUKA' : 'DITUTUP'}
                            </button>
                          </div>
                        )}

                      </div>
                    );
                  })}
                </div>
                
              </div>
              
              <div style={{ padding: '1rem 1.5rem', background: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Sistem akan autosimpan setiap togol.</span>
                <button onClick={() => setShowSessionModal(false)} type="button" style={{ background: '#0f172a', color: '#fff', border: 'none', padding: '0.65rem 1.5rem', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}>Tutup</button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL PENGURUSAN SEMESTER AKTIF */}
        {showSemesterModal && (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15, 23, 42, 0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(4px)', padding: '1.25rem' }}>
            <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', width: '100%', maxWidth: '400px', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)' }}>
              <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>Urus Senarai Semester</h3>
                <button type="button" onClick={() => setShowSemesterModal(false)} style={{ background: '#f1f5f9', border: 'none', color: '#64748b', cursor: 'pointer', padding: '0.4rem', borderRadius: '50%' }}><X size={18} /></button>
              </div>
              <div style={{ padding: '1.5rem' }}>
                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' }}>
                  <input type="text" placeholder="Tambah Semester Baru..." value={newItemText} onChange={(e) => setNewItemText(e.target.value)} style={{ flex: 1, padding: '0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.9rem', outline: 'none' }} />
                  <button onClick={addSemesterItem} type="button" style={{ background: '#0062ff', color: '#fff', border: 'none', padding: '0 1rem', borderRadius: '8px', cursor: 'pointer' }}><Plus size={18}/></button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '200px', overflowY: 'auto' }}>
                  {settings.availableSemesters.length === 0 ? <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem' }}>Tiada data semester.</p> : null}
                  {settings.availableSemesters.map((s, idx) => (
                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', padding: '0.65rem 1rem', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                      <span style={{ fontSize: '0.9rem', color: '#334155', fontWeight: 600 }}>{s}</span>
                      <button onClick={() => removeSemesterItem(s)} type="button" style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer' }}><Trash2 size={16}/></button>
                    </div>
                  ))}
                </div>
              </div>
              <div style={{ padding: '1rem 1.5rem', background: '#f8fafc', borderTop: '1px solid #f1f5f9', textAlign: 'right' }}>
                <button onClick={() => setShowSemesterModal(false)} type="button" style={{ background: '#0f172a', color: '#fff', border: 'none', padding: '0.65rem 1.5rem', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}>Tutup</button>
              </div>
            </div>
          </div>
        )}

      </div>
    </DashboardAdminLayout>
  );
}

const labelStyle = { display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' };
const inputStyle = { width: '100%', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.9rem', outline: 'none', background: '#fff', color: '#0f172a' };
const tabButtonStyle = (isActive: boolean, isSpecial: boolean = false) => ({
  display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.85rem 1rem', borderRadius: '10px', border: 'none', 
  background: isActive ? (isSpecial ? '#0f172a' : '#eff6ff') : 'transparent', 
  color: isActive ? (isSpecial ? '#fff' : '#0062ff') : '#475569', 
  fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', textAlign: 'left' as const, transition: 'all 0.2s'
});