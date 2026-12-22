# Azure CLI for Raycast

Check the Azure CLI session from the macOS menu bar and sign in through your browser.

## Setup

Install the [Azure CLI for macOS](https://learn.microsoft.com/en-us/cli/azure/install-azure-cli-macos). The extension searches the standard Homebrew binary directories and the PATH available to Raycast.

Run **Azure CLI Status** from Raycast search to add it to your menu bar.

## Usage

A green check indicates Azure CLI can obtain an access token for its current account. A red X means sign-in is required. A gray dash means the status is unknown. Open the menu for details or select **Refresh Status**. Raycast schedules background checks every five minutes.

Select **Sign in to Azure** to start browser sign-in. The extension disables the Azure CLI subscription picker for that invocation and supports accounts without subscriptions. Azure CLI manages the default subscription when one is available. Complete any Microsoft sign-in or MFA prompts in the browser.

## Local development

Run `npm ci` and `npm run dev`, then launch **Azure CLI Status** from Raycast search.
