/**
 * Anthropic Managed Agents environment shared by all LyP agents.
 *
 * Pre-installs system + Python deps the agents need at runtime so each
 * session boots ready to call the Python tools.
 */
export const lypProdEnvironment = {
  name: "lyp-prod",
  config: {
    type: "cloud" as const,
    networking: { type: "unrestricted" as const },
    packages: {
      apt: ["tesseract-ocr", "tesseract-ocr-spa"],
      pip: [
        "requests>=2.31",
        "beautifulsoup4>=4.12",
        "pandas>=2.2",
        "pytesseract>=0.3",
        "openpyxl>=3.1",
      ],
    },
  },
};
