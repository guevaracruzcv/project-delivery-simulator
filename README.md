# Project Delivery Simulator

A system dynamics exercise for managing a ministry project whose contract payments depend on written acceptance of deliverables. The player is the contractor's project manager, coordinating with the key lead expert, the ministry director and technical focal point, and the fiduciary team.

## Run the exercise

Download or clone this repository and open `index.html` in a browser. The application has no build step or external dependencies. If your browser restricts storage for local files, run `python -m http.server 8000` from this folder and visit `http://localhost:8000`. Your current run and archived scenarios are saved in that browser.

The dashboard starts at the January 18, 2027 kick-off. The fictional contract was signed on January 6. Contractor and beneficiary technical meetings take place every two weeks, with a separate monthly follow-up that includes the fiduciary project manager.

## First exercise

1. In **Baseline delivery**, open **Planning**. Keep four key experts, controlled pressure, and all scheduled technical meetings. Advance to the February 17 review and confirm written validation of the inception report.
2. On the dashboard, select **Prepare invoice** and then **Authorize payment** for the inception report. Advance to the March 17 review to confirm the simulated $45,000 payment.
3. Start another **Baseline delivery** run. In Month 1, choose **Hold only the first meeting** to miss the February 15 session. Restore full meeting coverage in Month 2, then invoice and authorize as soon as the report is validated. Compare the result in **Past runs**.

## Model and scenarios

Staffing changes take a month to take effect. Schedule pressure can increase initial output while accumulating fatigue and rework. Meeting coverage affects defects and review capacity. Written validation unlocks invoicing, and the project manager's authorization sends the invoice to the finance queue.

Use **New scenario** to compare a key expert absence, a ministry review delay, a fiduciary processing delay, and combined disruption. **Planning** includes a three-month forecast and options for no-cost and funded addenda. **Reports** and **Messages** contain the simulated meeting, acceptance, and payment records.

All contracts, organizations, dates, messages, and payments are fictional exercise data.
