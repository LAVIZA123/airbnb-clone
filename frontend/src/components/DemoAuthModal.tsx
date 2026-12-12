'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Award, Check, ShieldAlert, Sparkles, UserCheck, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { PropertyImage } from './PropertyImage';

export function DemoAuthModal() {
  const { authModalOpen, setAuthModalOpen, demoUsers, user, switchUser, logout } = useAuth();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<'all' | 'guest' | 'host'>('all');

  useEffect(() => {
    if (!authModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAuthModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authModalOpen, setAuthModalOpen]);

  const filteredUsers = useMemo(() => {
    if (roleFilter === 'guest') return demoUsers.filter((u) => u.role === 'guest' || u.role === 'both');
    if (roleFilter === 'host') return demoUsers.filter((u) => u.role === 'host' || u.role === 'both');
    return demoUsers;
  }, [demoUsers, roleFilter]);

  if (!authModalOpen) return null;

  const handleSelect = async (id: string) => {
    setPendingId(id);
    try {
      await switchUser(id);
    } finally {
      setPendingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Log in or sign up"
      onClick={() => setAuthModalOpen(false)}
    >
      <div
        className="relative max-h-[88vh] w-full max-w-[540px] overflow-y-auto rounded-2xl bg-white shadow-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#EBEBEB] bg-white px-6 py-4">
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            aria-label="Close modal"
            className="rounded-full p-1.5 hover:bg-[#F7F7F7] transition"
          >
            <X className="h-4 w-4 text-[#222222]" />
          </button>
          <h2 className="text-[16px] font-bold text-[#222222]">Log in or sign up</h2>
          <div className="w-7" />
        </div>

        <div className="p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-[22px] font-semibold leading-tight text-[#222222]">
                Welcome to Airbnb
              </h3>
              <p className="mt-1 text-xs text-[#717171]">
                Choose any seeded traveler or host account to explore persisted wishlists, trips,
                and host listings.
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FFF0F3] px-2.5 py-1 text-[11px] font-semibold text-[#FF385C]">
              <Sparkles className="h-3 w-3" />
              Demo Auth
            </span>
          </div>

          <div className="mt-4 flex items-center gap-2 border-b border-[#EBEBEB] pb-3">
            {(
              [
                ['all', `All accounts (${demoUsers.length})`],
                ['guest', 'Travelers'],
                ['host', 'Hosts'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRoleFilter(key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  roleFilter === key
                    ? 'bg-[#222222] text-white'
                    : 'bg-[#F7F7F7] text-[#222222] hover:bg-[#EBEBEB]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="mt-4 space-y-2.5">
            {filteredUsers.map((demo) => {
              const active = user?.id === demo.id;
              return (
                <button
                  key={demo.id}
                  type="button"
                  disabled={pendingId !== null}
                  onClick={() => void handleSelect(demo.id)}
                  className={`flex w-full items-center gap-3.5 rounded-xl border p-3.5 text-left transition ${
                    active
                      ? 'border-[#222222] bg-[#F7F7F7] shadow-sm'
                      : 'border-[#DDDDDD] hover:border-[#222222]'
                  }`}
                >
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-[#EBEBEB]">
                    <PropertyImage
                      src={demo.avatarUrl}
                      alt={demo.name}
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-semibold text-[#222222]">{demo.name}</span>
                      <span className="rounded-full bg-[#EBEBEB] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#222222]">
                        {demo.role === 'both' ? 'Host & Guest' : demo.role}
                      </span>
                      {demo.isSuperhost && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF0F3] px-2 py-0.5 text-[10px] font-semibold text-[#FF385C]">
                          <Award className="h-3 w-3" />
                          Superhost
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#717171]">{demo.email}</div>
                    <p className="mt-0.5 text-xs text-[#717171] line-clamp-1">{demo.bio}</p>
                  </div>

                  {active ? (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#222222] text-white">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  ) : (
                    <span className="hidden sm:inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#DDDDDD] px-2.5 py-1 text-[11px] font-semibold text-[#222222]">
                      <UserCheck className="h-3 w-3" />
                      Switch
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#EBEBEB] bg-[#F7F7F7] p-3 text-[11px] text-[#717171]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#FF385C]" />
            <p>
              <strong className="text-[#222222]">Educational Demonstration Mode:</strong> Passwords
              and external OAuth are mocked per assignment requirements; sessions sign authenticated
              tokens via <code className="text-[#222222]">/api/v1/auth/demo-login</code>.
            </p>
          </div>

          {user && (
            <div className="mt-4 flex items-center justify-between border-t border-[#EBEBEB] pt-4">
              <span className="text-xs text-[#717171]">
                Signed in as <strong className="text-[#222222]">{user.email}</strong>
              </span>
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  setAuthModalOpen(false);
                }}
                className="rounded-lg border border-[#DDDDDD] px-3 py-1.5 text-xs font-semibold text-[#FF385C] hover:border-[#FF385C] transition"
              >
                Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
