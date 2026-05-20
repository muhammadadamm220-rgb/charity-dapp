import { expect } from "chai";
import hre from "hardhat";

describe("CharityPlatform", function () {
  async function deployCharityFixture() {
    const [owner, beneficiary, donor1, donor2] = await hre.ethers.getSigners();
    const charity = await hre.ethers.deployContract("CharityPlatform");
    await charity.waitForDeployment();
    return { charity, owner, beneficiary, donor1, donor2 };
  }

  describe("Deployment", function () {
    it("Should start with 0 campaigns", async function () {
      const { charity } = await deployCharityFixture();
      expect(await charity.campaignCount()).to.equal(0n);
    });
  });

  describe("Campaign Creation", function () {
    it("Should create a campaign successfully", async function () {
      const { charity, beneficiary } = await deployCharityFixture();
      const target = hre.ethers.parseEther("10"); // 10 ETH
      const duration = 30n; // 30 days
      
      await expect(charity.createCampaign(
        beneficiary.address,
        "Help Children Education",
        "Providing schools with books",
        target,
        duration,
        "https://example.com/image.png"
      )).to.emit(charity, "CampaignCreated");

      const campaign = await charity.campaigns(1);
      expect(campaign.title).to.equal("Help Children Education");
      expect(campaign.target).to.equal(target);
      expect(campaign.beneficiary).to.equal(beneficiary.address);
      expect(campaign.active).to.equal(true);
    });
  });

  describe("Donating", function () {
    it("Should allow donations and update raising stats", async function () {
      const { charity, beneficiary, donor1 } = await deployCharityFixture();
      const target = hre.ethers.parseEther("5");
      await charity.createCampaign(
        beneficiary.address,
        "Save the Oceans",
        "Cleaning plastic",
        target,
        10n,
        "https://example.com/ocean.png"
      );

      const donationAmount = hre.ethers.parseEther("1");
      await expect(charity.connect(donor1).donateToCampaign(1, { value: donationAmount }))
        .to.emit(charity, "DonationReceived");

      const campaign = await charity.campaigns(1);
      expect(campaign.amountRaised).to.equal(donationAmount);

      const donations = await charity.getDonations(1);
      expect(donations.length).to.equal(1);
      expect(donations[0].donor).to.equal(donor1.address);
      expect(donations[0].amount).to.equal(donationAmount);
    });
  });
});
