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
        <div style={{ padding: '1rem', textAlign: 'center', color: '#94a3b8', background: '#020617', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem' }}>
          <span>Menyelaraskan video bilik tasmik...</span>
        </div>
      );
    }
    return this.props.children;
  }
}

function CompactTasmikControls() {
  const { isMicrophoneEnabled, isCameraEnabled, localParticipant } = useLocalParticipant();
  const participants = useParticipants();
  const room = useRoomContext();

  const toggleMic = async () => {
    if (localParticipant) {
      try {
        await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
      } catch {
        alert('Gagal mengakses mikrofon. Sila semak kebenaran pelayar.');
      }
    }
  };

  const toggleCam = async () => {
    if (localParticipant) {
      try {
        await localParticipant.setCameraEnabled(!isCameraEnabled);
      } catch {
        alert('Gagal mengakses kamera.');
      }
    }
  };

  const handleLeave = () => {
    if (room) room.disconnect();
  };

  return (
    <div style={{
      background: '#0f172a',
      padding: '0.4rem 0.7rem',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderTop: '1px solid #1e293b',
      height: '42px',
      flexShrink: 0
    }}>
      <div style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        fontSize: '0.68rem',
        fontWeight: 700,
        color: participants.length > 1 ? '#10b981' : '#94a3b8',
        background: '#1e293b',
        padding: '0.2rem 0.5rem',
        borderRadius: '20px'
      }}>
        <Users size={12} />
        <span>{participants.length} Aktif</span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <button
          type="button"
          onClick={toggleMic}
          style={{
            width: '30px',
            height: '30px',
            borderRadius: '50%',
            border: 'none',
            background: isMicrophoneEnabled ? '#334155' : '#ef4444',
            color: '#ffffff',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
          title={isMicrophoneEnabled ? 'Matikan Mikrofon' : 'Hidupkan Mikrofon'}
        >
          {isMicrophoneEnabled ? <Mic size={14} /> : <MicOff size={14} />}
        </button>

        <button
          type="button"
          onClick={toggleCam}
          style={{
            width: '30px',
            height: '30px',
            borderRadius: '50%',
            border: 'none',
            background: isCameraEnabled ? '#334155' : '#ef4444',
            color: '#ffffff',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
          title={isCameraEnabled ? 'Matikan Kamera' : 'Hidupkan Kamera'}
        >
          {isCameraEnabled ? <Video size={14} /> : <VideoOff size={14} />}
        </button>

        <button
          type="button"
          onClick={handleLeave}
          style={{
            width: '30px',
            height: '30px',
            borderRadius: '50%',
            border: 'none',
            background: '#dc2626',
            color: '#ffffff',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
          title="Tamatkan Panggilan"
        >
          <PhoneOff size={14} />
        </button>
      </div>
    </div>
  );
}

// Reka Letak Picture-in-Picture (PiP) Kompak: Jimat Ruang Menegak
function TasmikConference() {
  const cameraTracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { onlySubscribed: false }
  );

  const remoteTrack = cameraTracks.find(t => !t.participant.isLocal);
  const localTrack = cameraTracks.find(t => t.participant.isLocal);
  const mainTrack = remoteTrack || localTrack;

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '220px',
      maxHeight: '220px',
      width: '100%',
      background: '#020617',
      position: 'relative',
      overflow: 'hidden'
    }}>
      {/* Ruang Video Utama (178px) */}
      <div style={{
        flex: 1,
        position: 'relative',
        width: '100%',
        height: '178px',
        padding: '6px',
        background: '#020617',
        overflow: 'hidden'
      }}>
        {!mainTrack ? (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
            color: '#94a3b8',
            fontSize: '0.78rem'
          }}>
            <Loader2 className="animate-spin" size={22} color="#3b82f6" style={{ marginBottom: '0.35rem' }} />
            <span>Menyambungkan kamera...</span>
          </div>
        ) : (
          <>
            {/* SKRIN UTAMA: Wajah Pelajar (atau Guru jika belum ada peserta kedua) */}
            <div style={{ width: '100%', height: '100%', borderRadius: '10px', overflow: 'hidden', border: remoteTrack ? '1.5px solid #10b981' : '1px solid #334155' }}>
              <ParticipantTile
                key={`${mainTrack.participant.identity}_${mainTrack.source}`}
                trackRef={mainTrack}
                style={{ width: '100%', height: '100%' }}
              />
            </div>

            {/* SKRIN KECIL (PiP): Wajah Sendiri di Penjuru Kanan Bawah apabila peserta kedua bersambung */}
            {remoteTrack && localTrack && (
              <div style={{
                position: 'absolute',
                bottom: '12px',
                right: '12px',
                width: '86px',
                height: '64px',
                borderRadius: '8px',
                overflow: 'hidden',
                border: '2px solid #ffffff',
                boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                zIndex: 10,
                background: '#0f172a'
              }}>
                <ParticipantTile
                  key={`${localTrack.participant.identity}_${localTrack.source}_pip`}
                  trackRef={localTrack}
                  style={{ width: '100%', height: '100%' }}
                />
              </div>
            )}

            {/* Label kecil jika menunggu pelajar */}
            {!remoteTrack && (
              <div style={{
                position: 'absolute',
                top: '12px',
                left: '12px',
                background: 'rgba(15, 23, 42, 0.8)',
                color: '#38bdf8',
                fontSize: '0.65rem',
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}>
                <Loader2 className="animate-spin" size={10} />
                <span>Menunggu pelajar...</span>
              </div>
            )}
          </>
        )}
      </div>

      <RoomAudioRenderer />
      <CompactTasmikControls />

      {/* Kecilkan saiz teks nama peserta LiveKit supaya tidak menutup wajah */}
      <style jsx global>{`
        .lk-participant-metadata {
          padding: 2px 6px !important;
          font-size: 0.68rem !important;
        }
        .lk-participant-name {
          font-size: 0.68rem !important;
          max-width: 150px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .lk-participant-tile video {
          object-fit: cover !important;
        }
      `}</style>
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

      const endpoints = ['/api/get-participant-token', '/api/livekit', '/api/token'];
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
        setErrorMsg('Gagal memulakan bilik video.');
      }
      setIsLoadingToken(false);
    };

    fetchTokenSafely();
    return () => { isCancelled = true; };
  }, [roomName, userName]);

  const handleDisconnect = () => {
    setToken('');
    if (onDisconnect) onDisconnect();
  };

  if (isLoadingToken) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '220px',
        background: '#0f172a',
        color: '#94a3b8',
        borderRadius: '14px'
      }}>
        <Loader2 className="animate-spin" size={24} color="#0062ff" style={{ marginBottom: '0.5rem' }} />
        <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>Menyediakan bilik video...</span>
      </div>
    );
  }

  if (errorMsg || !token) {
    return (
      <div style={{
        padding: '1.25rem',
        textAlign: 'center',
        background: '#0f172a',
        color: '#f87171',
        borderRadius: '14px',
        height: '220px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <p style={{ margin: 0, fontWeight: 700, fontSize: '0.82rem' }}>{errorMsg || 'Token bilik tidak sah.'}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{
            marginTop: '0.75rem',
            padding: '0.4rem 0.85rem',
            borderRadius: '6px',
            border: 'none',
            background: '#0062ff',
            color: '#fff',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: '0.75rem'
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
        style={{ height: '220px', width: '100%', borderRadius: '14px', overflow: 'hidden' }}
      >
        <TasmikConference />
      </LiveKitRoom>
    </LiveKitErrorBoundary>
  );
}