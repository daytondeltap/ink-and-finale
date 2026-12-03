import { createRoot } from "react-dom/client";
import { GamePage } from "../src/routes/index";
import "../src/styles.css";

createRoot(document.getElementById("root")!).render(<GamePage />);
