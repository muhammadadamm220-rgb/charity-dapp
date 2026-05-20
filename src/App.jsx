import React, { useState, useEffect, useCallback, useMemo } from "react";
import { ethers, BrowserProvider, JsonRpcSigner } from "ethers";
import { 
  Heart, 
  LayoutDashboard, 
  PlusCircle, 
  HelpCircle, 
  Wallet, 
  TrendingUp, 
  Sparkles, 
  FolderHeart, 
  RefreshCw,
  Search,
  ExternalLink,
  ShieldCheck
} from "lucide-react";
import CampaignCard from "./components/CampaignCard";
import CampaignDetail from "./components/CampaignDetail";
import CreateCampaignModal from "./components/CreateCampaignModal";

// Wagmi & RainbowKit Imports
import { useAccount, useDisconnect, useConnectorClient } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";

// Load generated contract data
import contractData from "./contracts/contractData.json";

// Ethers Signer Converter for Wagmi Client
export function clientToSigner(client) {
  const { account, chain, transport } = client;
  const provider = new BrowserProvider(transport, {
    chainId: chain.id,
    name: chain.name,
    ensAddress: chain.contracts?.ensRegistry?.address,
  });
  const signer = new JsonRpcSigner(provider, account.address);
  return signer;
}

export function useEthersSigner({ chainId } = {}) {
  const { data: client } = useConnectorClient({ chainId });
  return useMemo(() => (client ? clientToSigner(client) : undefined), [client]);
}

export default function App() {
  // Wallet States (Synchronized via Wagmi & Ethers Signer Hook)
  const [signerAddress, setSignerAddress] = useState("");
  const [walletBalance, setWalletBalance] = useState("0");
  const [network, setNetwork] = useState(null);
  const [contract, setContract] = useState(null);

  // Wagmi Connection hook
  const { address, isConnected, chain } = useAccount();
  const signer = useEthersSigner();

  // App States
  const [campaigns, setCampaigns] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("explore"); // "explore", "dashboard", "stats"
  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Dashboard calculations
  const [globalStats, setGlobalStats] = useState({
    totalCampaigns: 0,
    totalRaised: "0",
    activeCount: 0
  });

  // Calculate global statistics from campaigns list
  const calculateStats = useCallback((allCampaigns) => {
    let totalRaisedWei = 0n;
    let active = 0;

    allCampaigns.forEach((c) => {
      totalRaisedWei += BigInt(c.amountRaised);
      if (c.active && (Number(c.deadline) * 1000 > Date.now())) {
        active++;
      }
    });

    setGlobalStats({
      totalCampaigns: allCampaigns.length,
      totalRaised: ethers.formatEther(totalRaisedWei),
      activeCount: active
    });
  }, []);

  // Fetch campaigns from Smart Contract
  const loadCampaigns = useCallback(async (activeContract) => {
    const currentContract = activeContract || contract;
    if (!currentContract) return;

    setIsLoading(true);
    try {
      const allCampaigns = await currentContract.getCampaigns();
      // Reverse to show newest first
      const reversed = [...allCampaigns].reverse();
      setCampaigns(reversed);
      calculateStats(reversed);
    } catch (error) {
      console.error("Error loading campaigns:", error);
    } finally {
      setIsLoading(false);
    }
  }, [contract, calculateStats]);

  // Synchronize Wagmi account state with local states
  useEffect(() => {
    const syncWallet = async () => {
      if (isConnected && address && signer) {
        try {
          setIsLoading(true);
          const balanceWei = await signer.provider.getBalance(address);
          const userBalance = ethers.formatEther(balanceWei);

          setSignerAddress(address);
          setWalletBalance(userBalance);
          setNetwork({
            chainId: BigInt(chain.id),
            name: chain.name
          });

          // Initialize Charity contract instance
          const contractInstance = new ethers.Contract(
            contractData.address,
            contractData.abi,
            signer
          );
          setContract(contractInstance);

          // Load campaigns
          await loadCampaigns(contractInstance);
        } catch (error) {
          console.error("Failed to sync wallet state:", error);
        } finally {
          setIsLoading(false);
        }
      } else if (!isConnected) {
        setSignerAddress("");
        setWalletBalance("0");
        setNetwork(null);
        setContract(null);
      }
    };

    syncWallet();
  }, [isConnected, address, signer, chain, loadCampaigns]);

  // Auto load read-only campaigns if wallet is not connected
  useEffect(() => {
    const initReadOnly = async () => {
      let readProvider;
      try {
        const defaultRpcUrl = "http://127.0.0.1:8545"; // Local node default
        readProvider = new ethers.JsonRpcProvider(defaultRpcUrl);
        await readProvider.getNetwork();
      } catch (error) {
        console.log("Local node not running. Falling back to public Sepolia RPC...");
        try {
          const publicRpcUrl = "https://eth-sepolia.publicnode.com";
          readProvider = new ethers.JsonRpcProvider(publicRpcUrl);
          await readProvider.getNetwork();
        } catch (err) {
          console.log("Public RPC offline. Awaiting wallet connection for read/write...");
          return;
        }
      }

      try {
        const readContract = new ethers.Contract(
          contractData.address,
          contractData.abi,
          readProvider
        );
        const allCampaigns = await readContract.getCampaigns();
        const reversed = [...allCampaigns].reverse();
        setCampaigns(reversed);
        calculateStats(reversed);
      } catch (err) {
        console.error("Error reading campaigns from provider:", err);
      }
    };
    
    if (!isConnected || !signerAddress) {
      initReadOnly();
    }
  }, [isConnected, signerAddress, calculateStats]);

  // Refresh helper
  const handleRefresh = () => {
    loadCampaigns();
  };

  // Filter campaigns based on tab & search query
  const filteredCampaigns = campaigns.filter((c) => {
    const matchesSearch = 
      c.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
      c.description.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    if (activeTab === "explore") {
      return true;
    } else if (activeTab === "dashboard") {
      // Creator match
      return signerAddress && c.creator.toLowerCase() === signerAddress.toLowerCase();
    }
    return true;
  });

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <aside className="sidebar glass">
        <a href="/" className="brand" onClick={(e) => { e.preventDefault(); setActiveTab("explore"); }}>
          <div className="brand-icon">
            <Heart size={22} style={{ fill: 'white' }} />
          </div>
          <div className="brand-text">
            <h1>Adam Charity</h1>
            <span>🛡️ Decentrallized Testnet</span>
          </div>
        </a>

        <ul className="nav-menu">
          <li>
            <div 
              className={`nav-link ${activeTab === "explore" ? "active" : ""}`}
              onClick={() => setActiveTab("explore")}
            >
              <LayoutDashboard />
              <span>Explore campaigns</span>
            </div>
          </li>
          {signerAddress && (
            <li>
              <div 
                className={`nav-link ${activeTab === "dashboard" ? "active" : ""}`}
                onClick={() => setActiveTab("dashboard")}
              >
                <FolderHeart />
                <span>My Campaigns</span>
              </div>
            </li>
          )}
          <li>
            <div 
              className={`nav-link ${activeTab === "stats" ? "active" : ""}`}
              onClick={() => setActiveTab("stats")}
            >
              <TrendingUp />
              <span>Transparency stats</span>
            </div>
          </li>
        </ul>

        {/* Sidebar Wallet Controller - RainbowKit Integrator */}
        <div className="wallet-box glass" style={{ display: 'flex', justifyContent: 'center', padding: '1.25rem 1rem' }}>
          <ConnectButton />
        </div>
      </aside>

      {/* Main Content Dashboard */}
      <main className="main-content">
        {/* Banner Title */}
        <div className="section-header" style={{ marginBottom: "2rem" }}>
          <div>
            <span style={{ color: 'var(--accent-primary)', fontSize: '0.85rem', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <Sparkles size={14} /> blockchain powered charity platform
            </span>
            <h1 style={{ fontSize: "2.4rem", fontFamily: "var(--font-heading)", fontWeight: 800, marginTop: "0.25rem" }}>
              Adam Charity Dapp
            </h1>
          </div>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <button className="btn btn-outline" style={{ width: 'auto' }} onClick={handleRefresh} disabled={isLoading}>
              <RefreshCw size={16} className={isLoading ? "spin" : ""} />
            </button>
            {signerAddress && (
              <button className="btn btn-success" style={{ width: 'auto' }} onClick={() => setShowCreateModal(true)}>
                <PlusCircle size={18} /> Launch Campaign
              </button>
            )}
          </div>
        </div>

        {/* Global Statistics Ribbon */}
        <section className="top-stats">
          <div className="stat-card glass">
            <div className="stat-icon primary">
              <TrendingUp size={24} />
            </div>
            <div className="stat-info">
              <h3>Total Campaigns</h3>
              <p>{globalStats.totalCampaigns}</p>
            </div>
          </div>
          <div className="stat-card glass">
            <div className="stat-icon success">
              <Heart size={24} />
            </div>
            <div className="stat-info">
              <h3>Total Funds Raised</h3>
              <p>{parseFloat(globalStats.totalRaised).toFixed(4)} ETH</p>
            </div>
          </div>
          <div className="stat-card glass">
            <div className="stat-icon purple">
              <FolderHeart size={24} />
            </div>
            <div className="stat-info">
              <h3>Active Fundraisers</h3>
              <p>{globalStats.activeCount}</p>
            </div>
          </div>
        </section>

        {/* Dynamic view tabs */}
        {activeTab !== "stats" ? (
          <div>
            {/* Search and Filters */}
            <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', flexGrow: 1, maxWidth: '450px' }}>
                <Search size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input 
                  type="text" 
                  placeholder="Search charity campaigns..." 
                  className="form-control"
                  style={{ paddingLeft: '2.75rem' }}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            {/* Campaign Grid Explorer */}
            {isLoading && campaigns.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '300px' }}>
                <div className="spinner" style={{ width: '40px', height: '40px', borderWidth: '4px', marginBottom: '1rem' }}></div>
                <p style={{ color: 'var(--text-secondary)' }}>Loading verified blockchain campaigns...</p>
              </div>
            ) : filteredCampaigns.length === 0 ? (
              <div className="glass" style={{ padding: '3rem', textAlign: 'center', borderRadius: '20px' }}>
                <HelpCircle size={48} style={{ color: 'var(--text-muted)', marginBottom: '1rem' }} />
                <h3>No Campaigns Found</h3>
                <p style={{ color: 'var(--text-muted)', marginTop: '0.5rem' }}>
                  {activeTab === "dashboard" 
                    ? "You haven't launched any charity campaigns yet."
                    : "No charity campaign matches your query. Try searching for something else!"}
                </p>
                {activeTab === "dashboard" && (
                  <button className="btn btn-success" style={{ width: 'auto', marginTop: '1.5rem' }} onClick={() => setShowCreateModal(true)}>
                    Launch Your First Campaign
                  </button>
                )}
              </div>
            ) : (
              <div className="campaign-grid">
                {filteredCampaigns.map((campaign) => (
                  <CampaignCard 
                    key={campaign.id} 
                    campaign={campaign} 
                    onClick={() => setSelectedCampaign(campaign)}
                  />
                ))}
              </div>
            )}
          </div>
        ) : (
          /* On-Chain Transparency Tab */
          <div className="glass" style={{ padding: '2rem', borderRadius: '24px' }}>
            <h3 style={{ fontSize: '1.5rem', marginBottom: '0.5rem', color: 'var(--text-primary)' }}>Blockchain Ledger Verification</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', marginBottom: '2rem' }}>
              Every single campaign created and donation made on Adam Charity is immutably stored on the blockchain. 
              Below is the verified ledger matching on-chain data.
            </p>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '1rem' }}>ID</th>
                    <th style={{ padding: '1rem' }}>Campaign Title</th>
                    <th style={{ padding: '1rem' }}>On-Chain Creator</th>
                    <th style={{ padding: '1rem' }}>On-Chain Beneficiary</th>
                    <th style={{ padding: '1rem' }}>Raised Balance</th>
                    <th style={{ padding: '1rem' }}>Goal Target</th>
                    <th style={{ padding: '1rem' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.length === 0 ? (
                    <tr>
                      <td colSpan="7" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                        No records stored on-chain yet.
                      </td>
                    </tr>
                  ) : (
                    campaigns.map((c) => {
                      const raised = ethers.formatEther(c.amountRaised);
                      const target = ethers.formatEther(c.target);
                      const isEnded = Number(c.deadline) * 1000 < Date.now();
                      
                      return (
                        <tr key={c.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', color: 'var(--text-primary)' }}>
                          <td style={{ padding: '1rem', fontWeight: 600 }}>#{Number(c.id)}</td>
                          <td style={{ padding: '1rem', fontWeight: 500 }}>{c.title}</td>
                          <td style={{ padding: '1rem' }} className="donor-addr">{c.creator.slice(0, 10)}...</td>
                          <td style={{ padding: '1rem' }} className="donor-addr">{c.beneficiary.slice(0, 10)}...</td>
                          <td style={{ padding: '1rem', color: 'var(--accent-success)', fontWeight: 700 }}>{parseFloat(raised).toFixed(3)} ETH</td>
                          <td style={{ padding: '1rem', fontWeight: 600 }}>{parseFloat(target).toFixed(3)} ETH</td>
                          <td style={{ padding: '1rem' }}>
                            {c.claimed ? (
                              <span style={{ color: 'var(--accent-purple)', fontSize: '0.8rem', fontWeight: 600 }}>Funds Claimed</span>
                            ) : !c.active ? (
                              <span style={{ color: 'var(--accent-danger)', fontSize: '0.8rem', fontWeight: 600 }}>Inactive</span>
                            ) : isEnded ? (
                              <span style={{ color: 'var(--accent-warning)', fontSize: '0.8rem', fontWeight: 600 }}>Ended</span>
                            ) : (
                              <span style={{ color: 'var(--accent-success)', fontSize: '0.8rem', fontWeight: 600 }}>Active</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div style={{ marginTop: '2rem', padding: '1.25rem', borderRadius: '16px', background: 'rgba(59, 130, 246, 0.03)', border: '1px solid rgba(59, 130, 246, 0.1)' }}>
              <h4 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1rem', color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
                <ShieldCheck size={16} style={{ color: 'var(--accent-primary)' }} /> Contract Verification
              </h4>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                Adam Charity smart contract address: <strong className="donor-addr">{contractData.address}</strong>. 
                You can inspect this contract ABI and code directly on the blockchain explorer using the contract hash.
              </p>
            </div>
          </div>
        )}
      </main>

      {/* Campaign Details Overlay */}
      {selectedCampaign && (
        <CampaignDetail 
          campaign={selectedCampaign}
          contract={contract}
          signerAddress={signerAddress}
          network={network}
          onClose={() => setSelectedCampaign(null)}
          onActionSuccess={() => {
            loadCampaigns();
            // Refresh currently viewed details campaign data
            const updated = campaigns.find(c => c.id === selectedCampaign.id);
            if (updated) setSelectedCampaign(updated);
          }}
        />
      )}

      {/* Launch Campaign Overlay */}
      {showCreateModal && (
        <CreateCampaignModal 
          contract={contract}
          network={network}
          onClose={() => setShowCreateModal(false)}
          onActionSuccess={() => {
            setShowCreateModal(false);
            loadCampaigns();
          }}
        />
      )}
    </div>
  );
}
