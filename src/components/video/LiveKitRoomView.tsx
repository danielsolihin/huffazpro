'use client';

import React, { useState, useEffect, Component, ErrorInfo, ReactNode } from 'react';
import {
  LiveKitRoom,
  RoomAudioRenderer,
  ParticipantTile,
  useTracks,
  useParticipants,
  useLocalParticipant,
  useRoomContext,
} from '@livekit/components-react';
import '@livekit/components-styles';
import { Track } from 'livekit-client';
import { Loader2, Mic, MicOff, Video, VideoOff, PhoneOff, Users } from 'lucide-react';

interface LiveKitRoomViewProps {
  roomName: string;
  userName: string;
  onDisconnect?: () => void;
}

// Pelindung ralat dalaman LiveKit
class LiveKitErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.warn("LiveKit warning intercepted:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8', background: '#020617', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span>Menyelaraskan video bilik tasmik...</span>
        </div>
      );
    }
    return this.props.children;
  }
}

// Kawalan Pantas Kompak (Ikon Sahaja + Status Peserta)
function CompactTasmikControls() {
  const { isMicrophoneEnabled, isCameraEnabled, localParticipant } = useLocalParticipant();
  const participants = useParticipants();
  const room = useRoomContext();

  const toggleMic = async () => {
    if (localParticipant) {
      try {
        await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
      } catch (err) {
        alert('Gagal mengakses mikrofon. Sila pastikan kebenaran mikrofon dibenarkan pada pelayar.');
      }
    }
  };

  const toggleCam = async () => {
    if (localParticipant) {
      try {
        await localParticipant.setCameraEnabled(!isCameraEnabled);
      } catch (err) {
        alert('Gagal mengakses kamera. Pastikan kamera tidak sedang digunakan oleh pelayar atau aplikasi lain.');
      }
    }
  };

  const handleLeave = () => {
    if (room) {
      room.disconnect();
    }
  };

  return (
    <div style={{
      background: '#0f172a',
      padding: '0.6rem 0.85rem',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderTop: '1px solid #1e293b'
    }}>
      {/* Indikator Bilangan Peserta di Bilik */}
      <div style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        fontSize: '0.72rem',
        fontWeight: 700,
        color: participants.length > 1 ? '#10b981' : '#94a3b8',
        background: '#1e293b',
        padding: '0.25rem 0.6rem',
        borderRadius: '20px'
      }}>
        <Users size={13} />
        <span>{participants.length} Dalam Bilik</span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
        {/* Butang Mikrofon */}
        <button
          type="button"
          onClick={toggleMic}
          style={{
            width: '36px',
            height: '36px',
            borderRadius: '50%',
            border: 'none',
            background: isMicrophoneEnabled ? '#334155' : '#ef4444',
            color: '#ffffff',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.2s'
          }}
          title={isMicrophoneEnabled ? 'Matikan Mikrofon' : 'Hidupkan Mikrofon'}
        >
          {isMicrophoneEnabled ? <Mic size={17} /> : <MicOff size={17} />}
        </button>

        {/* Butang Kamera */}
        <button
          type="button"
          onClick={toggleCam}
          style={{
            width: '36px',
            height: '36px',
            borderRadius: '50%',
            border: 'none',
            background: isCameraEnabled ? '#334155' : '#ef4444',
            color: '#ffffff',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.2s'
          }}
          title={isCameraEnabled ? 'Matikan Kamera' : 'Hidupkan Kamera'}
        >
          {isCameraEnabled ? <Video size={17} /> : <VideoOff size={17} />}
        </button>

        {/* Butang Tamatkan Panggilan */}
        <button
          type="button"
          onClick={handleLeave}
          style={{
            width: '36px',
            height: '36px',
            borderRadius: '50%',
            border: 'none',
            background: '#dc2626',
            color: '#ffffff',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.2s'
          }}
          title="Tamatkan Panggilan"
        >
          <PhoneOff size={16} />
        </button>
      </div>
    </div>
  );
}

// Susunan Video Guru & Pelajar (Menegak & Sentiasa Papar Peserta Walaupun Kamera Off)
function TasmikConference() {
  // TAMPALAN FIX UTAMA: withPlaceholder: true memastikan kotak peserta muncul sebaik sahaja mereka masuk bilik!
  const cameraTracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { onlySubscribed: false }
  );

  // Susun supaya peserta lain (Pelajar/Guru di sebelah sana) dipaparkan di ATAS (utama), dan video sendiri di BAWAH
  const sortedTracks = [...cameraTracks].sort((a, b) => {
    if (a.participant.isLocal === b.participant.isLocal) return 0;
    return a.participant.isLocal ? 1 : -1;
  });

  const hasRemoteParticipant = sortedTracks.some(t => !t.participant.isLocal);

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      width: '100%',
      minHeight: sortedTracks.length > 1 ? '420px' : '280px',
      background: '#020617',
      position: 'relative'
    }}>
      {/* Banner menunggu jika baru seorang peserta di dalam bilik LiveKit */}
      {!hasRemoteParticipant && sortedTracks.length > 0 && (
        <div style={{
          background: 'rgba(15, 23, 42, 0.85)',
          color: '#38bdf8',
          fontSize: '0.72rem',
          fontWeight: 700,
          padding: '0.35rem 0.75rem',
          textAlign: 'center',
          borderBottom: '1px solid #1e293b',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px'
        }}>
          <Loader2 className="animate-spin" size={13} />
          <span>Menunggu sambungan video peserta kedua...</span>
        </div>
      )}

      <div style={{
        flex: 1,
        display: 'grid',
        // Susun menegak (atas-bawah) supaya muat sempurna pada kolum 340px
        gridTemplateColumns: '1fr',
        gridTemplateRows: sortedTracks.length > 1 ? '1.25fr 1fr' : '1fr',
        gap: '8px',
        padding: '8px',
        minHeight: sortedTracks.length > 1 ? '360px' : '220px',
        background: '#020617'
      }}>
        {sortedTracks.length === 0 ? (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#94a3b8',
            fontSize: '0.85rem',
            padding: '2rem'
          }}>
            <Loader2 className="animate-spin" size={28} color="#3b82f6" style={{ marginBottom: '0.5rem' }} />
            <span>Menyambungkan kamera dan audio...</span>
          </div>
        ) : (
          sortedTracks.map((track) => (
            <ParticipantTile
              key={`${track.participant.identity}_${track.source}`}
              trackRef={track}
              style={{
                borderRadius: '12px',
                overflow: 'hidden',
                height: '100%',
                minHeight: sortedTracks.length > 1 ? '175px' : '210px',
                border: track.participant.isLocal ? '1px solid #334155' : '2px solid #10b981'
              }}
            />
          ))
        )}
      </div>

      <RoomAudioRenderer />
      <CompactTasmikControls />
    </div>
  );
}

export default function LiveKitRoomView({ roomName, userName, onDisconnect }: LiveKitRoomViewProps) {
  const [token, setToken] = useState<string>('');
  const [isLoadingToken, setIsLoadingToken] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(() => {
    let isCancelled = false;

    if (!roomName || !userName) return;

    const fetchTokenSafely = async () => {
      setIsLoadingToken(true);
      setErrorMsg('');

      const endpoints = [
        '/api/get-participant-token',
        '/api/livekit',
        '/api/token'
      ];

      let validToken = '';

      for (const ep of endpoints) {
        try {
          const resp = await fetch(`${ep}?room=${encodeURIComponent(roomName)}&username=${encodeURIComponent(userName)}`);
          if (!resp.ok) continue;

          const rawText = await resp.text();
          if (rawText.trim().startsWith('{')) {
            const data = JSON.parse(rawText);
            if (data.token) {
              validToken = data.token;
              break;
            }
          }
        } catch {
          // Teruskan carian endpoint seterusnya
        }
      }

      if (isCancelled) return;

      if (validToken) {
        setToken(validToken);
      } else {
        setErrorMsg('Gagal memulakan bilik panggilan video. Sila semak sambungan API LiveKit.');
      }
      setIsLoadingToken(false);
    };

    fetchTokenSafely();

    return () => {
      isCancelled = true;
    };
  }, [roomName, userName]);

  const handleDisconnect = () => {
    setToken('');
    if (onDisconnect) {
      onDisconnect();
    }
  };

  if (isLoadingToken) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        minHeight: '260px',
        background: '#0f172a',
        color: '#94a3b8',
        borderRadius: '16px'
      }}>
        <Loader2 className="animate-spin" size={30} color="#0062ff" style={{ marginBottom: '0.75rem' }} />
        <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Menyediakan bilik video...</span>
      </div>
    );
  }

  if (errorMsg || !token) {
    return (
      <div style={{
        padding: '2rem',
        textAlign: 'center',
        background: '#0f172a',
        color: '#f87171',
        borderRadius: '16px',
        minHeight: '240px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <p style={{ margin: 0, fontWeight: 700, fontSize: '0.9rem' }}>{errorMsg || 'Token bilik tidak sah.'}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{
            marginTop: '1rem',
            padding: '0.45rem 1rem',
            borderRadius: '8px',
            border: 'none',
            background: '#0062ff',
            color: '#fff',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: '0.8rem'
          }}
        >
          Muat Semula
        </button>
      </div>
    );
  }

  const livekitUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL;

  return (
    <LiveKitErrorBoundary>
      <LiveKitRoom
        video={true}
        audio={true}
        token={token}
        serverUrl={livekitUrl}
        data-lk-theme="default"
        onDisconnected={handleDisconnect}
        style={{ height: '100%', width: '100%', borderRadius: '16px', overflow: 'hidden' }}
      >
        <TasmikConference />
      </LiveKitRoom>
    </LiveKitErrorBoundary>
  );
}