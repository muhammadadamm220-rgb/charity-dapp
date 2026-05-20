import React, { useState } from "react";
import { ethers } from "ethers";
import { X, Award, ExternalLink } from "lucide-react";

export default function CreateCampaignModal({ contract, network, onClose, onActionSuccess }) {
  const [formData, setFormData] = useState({
    beneficiary: "",
    title: "",
    description: "",
    target: "",
    duration: "30",
    imageURI: ""
  });
  const [isLoading, setIsLoading] = useState(false);
  const [txNotif, setTxNotif] = useState(null);

  const getExplorerTxUrl = (txHash) => {
    if (network && network.chainId === 11155111n) {
      return `https://sepolia.etherscan.io/tx/${txHash}`;
    }
    return `https://sepolia.etherscan.io/tx/${txHash}`; // Default to Sepolia testnet explorer
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!contract) {
      alert("Please connect your wallet first.");
      return;
    }

    const { beneficiary, title, description, target, duration, imageURI } = formData;

    // Direct inputs validation
    if (!ethers.isAddress(beneficiary)) {
      alert("Please enter a valid Ethereum address for the beneficiary.");
      return;
    }
    if (parseFloat(target) <= 0) {
      alert("Goal target amount must be greater than 0 ETH.");
      return;
    }
    if (parseInt(duration) <= 0) {
      alert("Campaign duration must be at least 1 day.");
      return;
    }

    setIsLoading(true);
    setTxNotif({
      status: "pending",
      title: "Confirm in Wallet",
      message: "Please authorize the campaign creation transaction in your wallet.",
      hash: null
    });

    try {
      const targetWei = ethers.parseEther(target);
      const durationDays = BigInt(duration);

      const tx = await contract.createCampaign(
        beneficiary,
        title,
        description,
        targetWei,
        durationDays,
        imageURI
      );

      setTxNotif({
        status: "pending",
        title: "Deploying Campaign...",
        message: "Waiting for blockchain confirmation...",
        hash: tx.hash
      });

      const receipt = await tx.wait();

      setTxNotif({
        status: "success",
        title: "Campaign Launched!",
        message: "Your charity campaign is live and tracked on the blockchain.",
        hash: receipt.hash
      });

      // Clear Form
      setFormData({
        beneficiary: "",
        title: "",
        description: "",
        target: "",
        duration: "30",
        imageURI: ""
      });

      if (onActionSuccess) onActionSuccess();
    } catch (error) {
      console.error("Campaign creation failed:", error);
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

  return (
    <div className="modal-overlay">
      <div className="modal-content glass" style={{ maxWidth: "560px" }}>
        <button className="close-btn" onClick={onClose}>
          <X size={20} />
        </button>

        <h3 style={{ fontSize: "1.6rem", color: "var(--text-primary)", marginBottom: "0.5rem" }}>
          Launch Charity Campaign
        </h3>
        <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", marginBottom: "1.5rem" }}>
          Fill in the details to start a smart contract fundraising event on the blockchain.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="title">Campaign Title</label>
            <input 
              id="title"
              type="text" 
              name="title"
              placeholder="e.g. Save Faisalabad Orphanage Library"
              className="form-control"
              value={formData.title}
              onChange={handleInputChange}
              required
              disabled={isLoading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="description">Campaign Description / Story</label>
            <textarea 
              id="description"
              name="description"
              placeholder="Provide a detailed story about what this charity will fund..."
              className="form-control"
              value={formData.description}
              onChange={handleInputChange}
              required
              disabled={isLoading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="beneficiary">Beneficiary Web3 Address (Receives Funds)</label>
            <input 
              id="beneficiary"
              type="text" 
              name="beneficiary"
              placeholder="0x..."
              className="form-control"
              value={formData.beneficiary}
              onChange={handleInputChange}
              required
              disabled={isLoading}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="target">Goal Target (ETH)</label>
              <input 
                id="target"
                type="number" 
                step="0.001"
                min="0.0001"
                name="target"
                placeholder="e.g. 1.5"
                className="form-control"
                value={formData.target}
                onChange={handleInputChange}
                required
                disabled={isLoading}
              />
            </div>
            
            <div className="form-group">
              <label htmlFor="duration">Duration (Days)</label>
              <input 
                id="duration"
                type="number" 
                min="1"
                name="duration"
                className="form-control"
                value={formData.duration}
                onChange={handleInputChange}
                required
                disabled={isLoading}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="imageURI">Campaign Cover Image URL</label>
            <input 
              id="imageURI"
              type="url" 
              name="imageURI"
              placeholder="e.g. https://images.unsplash.com/photo-..."
              className="form-control"
              value={formData.imageURI}
              onChange={handleInputChange}
              disabled={isLoading}
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ marginTop: "0.5rem" }} disabled={isLoading}>
            {isLoading ? <div className="spinner"></div> : "Deploy to Testnet"}
          </button>
        </form>

        {/* Transaction Popup inside modal */}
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
                    View on Etherscan <ExternalLink size={12} />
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
