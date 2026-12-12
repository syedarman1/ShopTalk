import "./globals.css";

export const metadata = {
  title: "ShopTalk — Interactive demo",
  description: "Try texting a sample Shopify store with Poke. Explore sales, orders, inventory and customers.",
};

export default function RootLayout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
