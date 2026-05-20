import React from "react";
import { ethers } from "ethers";
import { Calendar, Award, CheckCircle2, AlertCircle } from "lucide-react";

export default function CampaignCard({ campaign, onClick }) {
  const {
    id,
    title,
    description,
    target,
    deadline,
    amountRaised,
    imageURI,
    claimed,
    active,
  } = campaign;

  // Format values from Wei
  const formattedRaised = ethers.formatEther(amountRaised);
  const formattedTarget = ethers.formatEther(target);
  
  // Calculate progress percentage
  const raisedNum = parseFloat(formattedRaised);
  const targetNum = parseFloat(formattedTarget);
  const progressPercent = Math.min(Math.round((raisedNum / targetNum) * 100), 100);

  // Time remaining calculation
  const deadlineMs = Number(deadline) * 1000;
  const isTimeEnded = deadlineMs < Date.now();
  const timeRemainingDays = isTimeEnded 
    ? 0 
    : Math.ceil((deadlineMs - Date.now()) / (1000 * 60 * 60 * 24));

  // Determine campaign badge/status
  let statusBadge = <span className="campaign-tag tag-active">Active</span>;
  if (claimed) {
    statusBadge = <span className="campaign-tag tag-claimed">Claimed</span>;
  } else if (!active) {
    statusBadge = <span className="campaign-tag tag-ended">Paused</span>;
  } else if (isTimeEnded) {
    statusBadge = <span className="campaign-tag tag-ended">Ended</span>;
  }

  // Fallback image if URI is invalid or empty
  const coverImage = imageURI || "https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?q=80&w=600&auto=format&fit=crop";

  return (
    <div className="campaign-card glass" onClick={onClick}>
      <img 
        src={coverImage} 
        alt={title} 
        className="campaign-card-image"
        onError={(e) => {
          e.target.src = "https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?q=80&w=600&auto=format&fit=crop";
        }}
      />
      
      <div className="campaign-card-body">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          {statusBadge}
          {progressPercent >= 100 && (
            <span style={{ color: 'var(--accent-success)', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.2rem', fontWeight: 600 }}>
              <CheckCircle2 size={14} /> Goal Met
            </span>
          )}
        </div>

        <h3 className="campaign-title">{title}</h3>
        <p className="campaign-description">{description}</p>

        {/* Progress Section */}
        <div className="progress-container">
          <div className="progress-header">
            <span style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>{progressPercent}% raised</span>
            <span style={{ color: 'var(--text-muted)' }}>Goal: {formattedTarget} ETH</span>
          </div>
          <div className="progress-bar-bg">
            <div 
              className="progress-bar-fill" 
              style={{ width: `${progressPercent}%` }}
            ></div>
          </div>
        </div>

        {/* Footer Metrics */}
        <div className="campaign-footer">
          <div className="campaign-stat">
            <span>Raised</span>
            <p style={{ color: 'var(--accent-success)' }}>{parseFloat(formattedRaised).toFixed(4)} ETH</p>
          </div>

          <div className="campaign-stat" style={{ alignItems: 'flex-end' }}>
            <span>Time Left</span>
            <p style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: isTimeEnded ? 'var(--accent-danger)' : 'var(--text-primary)' }}>
              <Calendar size={14} />
              {isTimeEnded ? "Expired" : `${timeRemainingDays} days`}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
