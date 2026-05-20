import React, { useState, useEffect } from "react";
import { ethers } from "ethers";
import { X, Heart, ShieldAlert, Award, Calendar, CheckCircle2, User, Wallet, ExternalLink } from "lucide-react";

export default function CampaignDetail({ campaign, contract, signerAddress, network, onClose, onActionSuccess }) {
  const [donateAmount, setDonateAmount] = useState("");
  const [donations, setDonations] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [donationsLoading, setDonationsLoading] = useState(false);
  const [txNotif, setTxNotif] = useState(null);

  const {
    id,
    creator,
    beneficiary,
    title,
    description,
    target,
    deadline,
    amountRaised,
    imageURI,
    claimed,
    active,
  } = campaign;

  const formattedRaised = ethers.formatEther(amountRaised);
  const formattedTarget = ethers.formatEther(target);
  const progressPercent = Math.min(Math.round((parseFloat(formattedRaised) / parseFloat(formattedTarget)) * 100), 100);

  const deadlineMs = Number(deadline) * 1000;
  const isTimeEnded = deadlineMs < Date.now();
  const timeRemainingDays = isTimeEnded 
    ? 0 
    : Math.ceil((deadlineMs - Date.now()) / (1000 * 60 * 60 * 24));

  const isCreatorOrBeneficiary = 
    signerAddress && 
    (signerAddress.toLowerCase() === creator.toLowerCase() || 
     signerAddress.toLowerCase() === beneficiary.toLowerCase());

  // Block explorer link resolver
  const getExplorerTxUrl = (txHash) => {
    if (network && network.chainId === 11155111n) {
      return `https://sepolia.etherscan.io/tx/${txHash}`;
    }
    // Custom block explorer simulator or local message
    return `https://sepolia.etherscan.io/tx/${txHash}`; // Default to Sepolia as requested for testnet viewing
  };

  // Fetch donations for this campaign
  const fetchDonations = async () => {
    if (!contract) return;
    setDonationsLoading(true);
    try {
      const donationList = await contract.getDonations(id);
      const formatted = donationList.map((d) => ({
        donor: d.donor,
        amount: ethers.formatEther(d.amount),
        timestamp: new Date(Number(d.timestamp) * 1000).toLocaleString(),
      }));
      // Reverse to show latest first
      setDonations(formatted.reverse());
    } catch (error) {
      console.error("Error fetching donations:", error);
    } finally {
      setDonationsLoading(false);
    }
  };

  useEffect(() => {
    fetchDonations();
  }, [id, contract]);

  // Handle donation action
  const handleDonate = async (e) => {
    e.preventDefault();
    if (!contract) {
      alert("Please connect your wallet first.");
      return;
    }
    if (!donateAmount || parseFloat(donateAmount) <= 0) {
      alert("Please enter a valid ETH donation amount.");
      return;
    }

    setIsLoading(true);
    setTxNotif({
      status: "pending",
      title: "Transaction Initiated",
      message: "Please confirm the transaction in MetaMask.",
      hash: null
    });

    try {
      const parsedAmount = ethers.parseEther(donateAmount);
      const tx = await contract.donateToCampaign(id, { value: parsedAmount });
      
      setTxNotif({
        status: "pending",
        title: "Transaction Broadcasted",
        message: "Waiting for confirmation on the blockchain...",
        hash: tx.hash
      });

      const receipt = await tx.wait();
      
      setTxNotif({
        status: "success",
        title: "Donation Successful!",
        message: "Thank you for your generous contribution to Adam Charity!",
        hash: receipt.hash
      });

      setDonateAmount("");
      fetchDonations();
      if (onActionSuccess) onActionSuccess();
    } catch (error) {
      console.error("Donation failed:", error);
      setTxNotif({
        status: "error",
        title: "Transaction Failed",
        message: error.reason || error.message || "MetaMask transaction rejected.",
        hash: null
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Handle withdrawal action
  const handleWithdraw = async () => {
    if (!contract) return;
    setIsLoading(true);
    setTxNotif({
      status: "pending",
      title: "Withdrawal Initiated",
      message: "Please confirm in your wallet.",
      hash: null
    });

    try {
      const tx = await contract.withdrawFunds(id);
      
      setTxNotif({
        status: "pending",
        title: "Claiming Funds...",
        message: "Waiting for transaction execution...",
        hash: tx.hash
      });

      const receipt = await tx.wait();
      
      setTxNotif({
        status: "success",
        title: "Withdrawal Completed!",
        message: "Funds successfully claimed and transferred to the beneficiary.",
        hash: receipt.hash
      });

      if (onActionSuccess) onActionSuccess();
    } catch (error) {
      console.error("Withdrawal failed:", error);
      setTxNotif({
        status: "error",
        title: "Withdrawal Failed",
        message: error.reason || error.message || "MetaMask transaction rejected.",
        hash: null
      });
    } finally {
      setIsLoading(false);
    }
  };

  const coverImage = imageURI || "https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?q=80&w=600&auto=format&fit=crop";

  return (
    <div className="modal-overlay">
      <div className="modal-content glass detail-content">
        <button className="close-btn" onClick={onClose}>
          <X size={20} />
        </button>

        {/* Left Side: Campaign details */}
        <div className="detail-left">
          <img 
            src={coverImage} 
            alt={title} 
            style={{ width: "100%", height: "240px", objectFit: "cover", borderRadius: "16px", border: "1px solid var(--border-color)" }}
            onError={(e) => {
              e.target.src = "https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?q=80&w=600&auto=format&fit=crop";
            }}
          />

          <div>
            <span className="campaign-tag tag-active" style={{ marginRight: '0.5rem' }}>Campaign #{Number(id)}</span>
            {claimed && <span className="campaign-tag tag-claimed">Claimed</span>}
            {!active && !claimed && <span className="campaign-tag tag-ended">Inactive</span>}
            {isTimeEnded && !claimed && <span className="campaign-tag tag-ended">Ended</span>}
          </div>

          <h2 style={{ fontSize: "1.8rem", color: "var(--text-primary)" }}>{title}</h2>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <User size={14} className="text-primary" />
              <span>Creator: <strong className="donor-addr">{creator.slice(0, 6)}...{creator.slice(-4)}</strong></span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <Wallet size={14} className="text-success" />
              <span>Beneficiary: <strong className="donor-addr">{beneficiary.slice(0, 6)}...{beneficiary.slice(-4)}</strong></span>
            </div>
          </div>

          <div style={{ borderTop: "1px solid var(--border-color)", paddingTop: "1rem" }}>
            <h4 style={{ color: "var(--text-primary)", marginBottom: "0.5rem" }}>Campaign Story</h4>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.95rem", lineHeight: "1.6", whiteSpace: "pre-wrap" }}>
              {description}
            </p>
          </div>
        </div>

        {/* Right Side: Donation & Withdraw actions */}
        <div className="detail-right">
          {/* Progress Tracker Box */}
          <div className="glass" style={{ padding: "1.5rem", borderRadius: "16px" }}>
            <h4 style={{ marginBottom: "1rem", color: "var(--text-primary)" }}>Campaign Funding Tracker</h4>

            <div className="progress-container">
              <div className="progress-header">
                <span style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>{progressPercent}% raised</span>
                <span style={{ color: 'var(--text-muted)' }}>Goal: {formattedTarget} ETH</span>
              </div>
              <div className="progress-bar-bg">
                <div className="progress-bar-fill" style={{ width: `${progressPercent}%` }}></div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>RAISED</span>
                <p style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--accent-success)', fontFamily: 'var(--font-heading)' }}>
                  {parseFloat(formattedRaised).toFixed(4)} ETH
                </p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>DAYS REMAINING</span>
                <p style={{ fontSize: '1.25rem', fontWeight: 800, fontFamily: 'var(--font-heading)', color: isTimeEnded ? 'var(--accent-danger)' : 'var(--text-primary)' }}>
                  {isTimeEnded ? "Expired" : `${timeRemainingDays} Days`}
                </p>
              </div>
            </div>
          </div>

          {/* Donation Action form */}
          {active && !isTimeEnded && !claimed ? (
            <div className="glass" style={{ padding: "1.5rem", borderRadius: "16px" }}>
              <h4 style={{ marginBottom: "1rem", color: "var(--text-primary)", display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Heart size={18} style={{ color: 'var(--accent-danger)' }} /> Back this Campaign
              </h4>
              <form onSubmit={handleDonate}>
                <div className="form-group">
                  <label htmlFor="donation-amount">Donation Amount (ETH)</label>
                  <input 
                    id="donation-amount"
                    type="number" 
                    step="0.001" 
                    min="0.0001"
                    placeholder="e.g. 0.05"
                    className="form-control"
                    value={donateAmount}
                    onChange={(e) => setDonateAmount(e.target.value)}
                    required
                    disabled={isLoading}
                  />
                </div>
                <button type="submit" className="btn btn-success" disabled={isLoading}>
                  {isLoading ? <div className="spinner"></div> : "Donate with Web3"}
                </button>
              </form>
            </div>
          ) : (
            <div className="glass" style={{ padding: "1.5rem", borderRadius: "16px", background: "rgba(239, 68, 68, 0.03)" }}>
              <p style={{ color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
                <ShieldAlert size={16} style={{ color: 'var(--accent-warning)' }} />
                This campaign is not accepting donations.
              </p>
            </div>
          )}

          {/* Administrative / Withdrawal section */}
          {isCreatorOrBeneficiary && parseFloat(formattedRaised) > 0 && !claimed && (
            <div className="glass" style={{ padding: "1.5rem", borderRadius: "16px", border: "1px solid rgba(139, 92, 246, 0.2)" }}>
              <h4 style={{ color: "var(--text-primary)", marginBottom: "0.5rem", display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Award size={18} style={{ color: 'var(--accent-purple)' }} /> Creator Management
              </h4>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                You are recognized as the Creator or Beneficiary. You can now claim the raised {formattedRaised} ETH.
              </p>
              <button onClick={handleWithdraw} className="btn btn-primary" disabled={isLoading}>
                {isLoading ? <div className="spinner"></div> : "Withdraw Campaign Funds"}
              </button>
            </div>
          )}

          {/* Donation Log history */}
          <div className="glass" style={{ padding: "1.5rem", borderRadius: "16px", flexGrow: 1 }}>
            <h4 style={{ marginBottom: "0.75rem", color: "var(--text-primary)" }}>Recent Donors ({donations.length})</h4>
            
            {donationsLoading ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '1rem' }}>
                <div className="spinner"></div>
              </div>
            ) : donations.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', textAlign: 'center', padding: '1rem' }}>
                No donations yet. Be the first to donate!
              </p>
            ) : (
              <ul className="donation-history">
                {donations.map((donation, index) => (
                  <li key={index} className="donation-item">
                    <div>
                      <p className="donor-addr" title={donation.donor}>
                        {donation.donor.slice(0, 6)}...{donation.donor.slice(-4)}
                      </p>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{donation.timestamp}</span>
                    </div>
                    <span className="donor-val">+{donation.amount} ETH</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Transaction Notification Overlay */}
        {txNotif && (
          <div className={`tx-notif glass ${txNotif.status === 'success' ? 'success' : txNotif.status === 'pending' ? 'pending' : ''}`} style={{
            position: 'absolute',
            bottom: '1.5rem',
            left: '1.5rem',
            right: '1.5rem',
            maxWidth: 'none',
            zIndex: 100,
          }}>
            <div style={{ flexGrow: 1 }}>
              <p className="tx-notif-title">{txNotif.title}</p>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{txNotif.message}</p>
              
              {txNotif.hash && (
                <div>
                  <a 
                    href={getExplorerTxUrl(txNotif.hash)}
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="tx-notif-link"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                  >
                    View Transaction on Etherscan <ExternalLink size={12} />
                  </a>
                  <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', wordBreak: 'break-all', marginTop: '0.25rem' }}>
                    Tx Hash: {txNotif.hash}
                  </p>
                </div>
              )}
            </div>
            <button className="close-btn" style={{ position: 'relative', top: 0, right: 0 }} onClick={() => setTxNotif(null)}>
              <X size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
