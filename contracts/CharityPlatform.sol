// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract CharityPlatform {
    struct Donation {
        address donor;
        uint256 amount;
        uint256 timestamp;
    }

    struct Campaign {
        uint256 id;
        address creator;
        address payable beneficiary;
        string title;
        string description;
        uint256 target;
        uint256 deadline;
        uint256 amountRaised;
        string imageURI;
        bool claimed;
        bool active;
    }

    uint256 public campaignCount = 0;
    mapping(uint256 => Campaign) public campaigns;
    mapping(uint256 => Donation[]) public campaignDonations;

    event CampaignCreated(
        uint256 indexed id,
        address indexed creator,
        address indexed beneficiary,
        string title,
        uint256 target,
        uint256 deadline
    );

    event DonationReceived(
        uint256 indexed campaignId,
        address indexed donor,
        uint256 amount,
        uint256 timestamp
    );

    event FundsWithdrawn(
        uint256 indexed campaignId,
        address indexed beneficiary,
        uint256 amount
    );

    event CampaignStatusChanged(
        uint256 indexed campaignId,
        bool active
    );

    // Modifier to check campaign existence
    modifier campaignExists(uint256 _id) {
        require(_id > 0 && _id <= campaignCount, "Campaign does not exist.");
        _;
    }

    // Modifier to restrict access to creator/beneficiary
    modifier onlyAuthorized(uint256 _id) {
        require(
            msg.sender == campaigns[_id].creator || msg.sender == campaigns[_id].beneficiary,
            "Only creator or beneficiary can perform this action."
        );
        _;
    }

    /**
     * @dev Creates a new charity campaign.
     * @param _beneficiary Address that will receive the funds.
     * @param _title Title of the charity campaign.
     * @param _description Description of what the funds will be used for.
     * @param _target Goal amount to raise in Wei.
     * @param _durationInDays Number of days the campaign will be active.
     * @param _imageURI URL link to campaign cover image.
     */
    function createCampaign(
        address payable _beneficiary,
        string memory _title,
        string memory _description,
        uint256 _target,
        uint256 _durationInDays,
        string memory _imageURI
    ) public returns (uint256) {
        require(_beneficiary != address(0), "Beneficiary address cannot be zero.");
        require(bytes(_title).length > 0, "Title cannot be empty.");
        require(_target > 0, "Target must be greater than 0.");
        require(_durationInDays > 0, "Duration must be at least 1 day.");

        campaignCount++;
        uint256 deadline = block.timestamp + (_durationInDays * 1 days);

        campaigns[campaignCount] = Campaign({
            id: campaignCount,
            creator: msg.sender,
            beneficiary: _beneficiary,
            title: _title,
            description: _description,
            target: _target,
            deadline: deadline,
            amountRaised: 0,
            imageURI: _imageURI,
            claimed: false,
            active: true
        });

        emit CampaignCreated(
            campaignCount,
            msg.sender,
            _beneficiary,
            _title,
            _target,
            deadline
        );

        return campaignCount;
    }

    /**
     * @dev Donates Ether to a campaign.
     * @param _campaignId The ID of the campaign to donate to.
     */
    function donateToCampaign(uint256 _campaignId) public payable campaignExists(_campaignId) {
        Campaign storage campaign = campaigns[_campaignId];
        require(campaign.active, "Campaign is not active.");
        require(block.timestamp < campaign.deadline, "Campaign deadline has passed.");
        require(msg.value > 0, "Donation amount must be greater than 0.");

        campaign.amountRaised += msg.value;

        campaignDonations[_campaignId].push(Donation({
            donor: msg.sender,
            amount: msg.value,
            timestamp: block.timestamp
        }));

        emit DonationReceived(_campaignId, msg.sender, msg.value, block.timestamp);
    }

    /**
     * @dev Withdraws raised funds for the campaign.
     * @param _campaignId The ID of the campaign to withdraw funds from.
     */
    function withdrawFunds(uint256 _campaignId) public campaignExists(_campaignId) onlyAuthorized(_campaignId) {
        Campaign storage campaign = campaigns[_campaignId];
        require(campaign.amountRaised > 0, "No funds to withdraw.");
        require(!campaign.claimed, "Funds have already been claimed.");

        uint256 amountToTransfer = campaign.amountRaised;
        campaign.claimed = true;
        campaign.active = false; // Mark inactive after funds are successfully claimed

        (bool success, ) = campaign.beneficiary.call{value: amountToTransfer}("");
        require(success, "Transfer to beneficiary failed.");

        emit FundsWithdrawn(_campaignId, campaign.beneficiary, amountToTransfer);
        emit CampaignStatusChanged(_campaignId, false);
    }

    /**
     * @dev Manually toggles active status (can be used to pause campaign by creator).
     * @param _campaignId The ID of the campaign.
     * @param _active New status of the campaign.
     */
    function toggleActive(uint256 _campaignId, bool _active) public campaignExists(_campaignId) onlyAuthorized(_campaignId) {
        campaigns[_campaignId].active = _active;
        emit CampaignStatusChanged(_campaignId, _active);
    }

    /**
     * @dev Retrieves all campaigns in a single call.
     */
    function getCampaigns() public view returns (Campaign[] memory) {
        Campaign[] memory allCampaigns = new Campaign[](campaignCount);
        for (uint256 i = 1; i <= campaignCount; i++) {
            allCampaigns[i - 1] = campaigns[i];
        }
        return allCampaigns;
    }

    /**
     * @dev Retrieves all donations made to a campaign.
     */
    function getDonations(uint256 _campaignId) public view campaignExists(_campaignId) returns (Donation[] memory) {
        return campaignDonations[_campaignId];
    }
}
