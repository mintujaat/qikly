import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Copy, Gift, Share2 } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { apiFetch, formatDate, formatMoney } from "../lib/api";

export default function ReferPage() {
  const { me, showToast } = useStore();
  const [info, setInfo] = useState(null);

  useEffect(() => {
    if (!me) return;
    apiFetch("/api/user/referrals")
      .then(setInfo)
      .catch(() => {});
  }, [me]);

  if (!me) {
    return (
      <div className="container page-wrap">
        <div className="card card-pad" style={{ textAlign: "center", padding: 32 }}>
          <Gift size={40} style={{ margin: "0 auto 10px", color: "var(--accent)" }} />
          <h2 style={{ margin: "0 0 6px" }}>Login to Refer & Earn</h2>
          <Link to="/auth?next=/refer" className="btn btn-primary">
            Login
          </Link>
        </div>
      </div>
    );
  }

  const code = info?.code || me.referralCode || "";
  const inviteUrl = `${window.location.origin}/auth?ref=${encodeURIComponent(code)}`;

  function copyText(text, label) {
    navigator.clipboard?.writeText(text);
    showToast(`${label} copied!`);
  }

  function shareInvite() {
    const text = `🪔 Shop Diwali Mega Sale on Qikly! Use my invite link: ${inviteUrl}`;
    if (navigator.share) {
      navigator.share({ title: "Qikly Diwali Sale", text, url: inviteUrl }).catch(() => {});
    } else {
      copyText(inviteUrl, "Invite link");
    }
  }

  return (
    <div className="container page-wrap">
      <div className="diwali-hero" style={{ marginTop: 0, marginBottom: 16 }}>
        <span className="festive-pill">🎁 DIWALI REFERRAL BONUS</span>
        <h1 style={{ marginTop: 10 }}>Invite Friends & Earn {formatMoney(info?.rewardAmount || 0)}</h1>
        <p>Share your personal invite link. When your friend places their first Diwali order, you earn bonus balance!</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-primary" onClick={shareInvite}>
            <Share2 size={15} /> Share Invite Link
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ background: "rgba(255,255,255,0.14)", color: "#fffbeb" }}
            onClick={() => copyText(code, "Referral code")}
          >
            <Copy size={15} /> {code || "Loading…"}
          </button>
        </div>
      </div>

      <div className="card card-pad">
        <h3 style={{ margin: "0 0 12px" }}>Invited Friends ({info?.count || 0})</h3>
        {!info?.users?.length ? (
          <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
            No referrals yet. Share your link on WhatsApp or Telegram!
          </p>
        ) : (
          <div className="form-stack">
            {info.users.map((u) => (
              <div
                key={u.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "10px 0",
                  borderBottom: "1px solid var(--border-subtle)",
                }}
              >
                <div>
                  <strong style={{ fontSize: 14 }}>{u.name}</strong>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {formatDate(u.createdAt)}
                  </div>
                </div>
                <span className={`status-pill status-${u.status || "pending"}`}>{u.status || "joined"}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
