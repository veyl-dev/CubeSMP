"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
type Account = { id: string; email: string; minecraftName: string; role: string };
export default function AuthNav() {
  const [user,setUser]=useState<Account|null>(null);
  const [ready,setReady]=useState(false);
  const [busy,setBusy]=useState(false);
  const router=useRouter();
  useEffect(()=>{
    let active=true;
    fetch("/api/auth/me",{credentials:"same-origin",cache:"no-store"})
      .then(async r=>r.ok?r.json():{user:null})
      .then(d=>{if(active)setUser(d.user??null);})
      .catch(()=>{if(active)setUser(null);})
      .finally(()=>{if(active)setReady(true);});
    return ()=>{active=false;};
  },[]);
  async function logout(){
    setBusy(true);
    try{
      const r=await fetch("/api/auth/logout",{method:"POST",credentials:"same-origin"});
      if(!r.ok)throw new Error("Logout failed");
      setUser(null);router.refresh();
    }catch{}finally{setBusy(false);}
  }
  if(!ready)return <div className="h-10 w-28 animate-pulse rounded-xl bg-white/[.06]"/>;
  if(!user)return <div className="flex items-center gap-3">
    <Link href="/login" className="hidden text-sm font-bold text-slate-300 hover:text-white sm:block">Log in</Link>
    <Link href="/register" className="rounded-xl border border-sky-400/30 bg-sky-400/10 px-4 py-2.5 text-sm font-extrabold text-sky-300 hover:bg-sky-400/20">My account</Link>
  </div>;
  const destination=["OWNER","ADMIN","MODERATOR"].includes(user.role)?"/admin":"/dashboard";
  return <div className="flex items-center gap-2 sm:gap-3">
    <span className="hidden text-right sm:block"><span className="block text-xs font-bold text-white">{user.minecraftName}</span><span className="block text-[10px] text-sky-300">Signed in</span></span>
    <Link href={destination} className="rounded-xl bg-brand-gradient px-4 py-2.5 text-sm font-extrabold text-white hover:brightness-110">My account</Link>
    <button type="button" onClick={logout} disabled={busy} className="rounded-xl border border-white/10 px-3 py-2.5 text-xs font-bold text-slate-300 hover:border-rose-400/40 hover:text-white disabled:opacity-50">{busy?"…":"Log out"}</button>
  </div>;
}