import { BrowserRouter } from "react-router-dom";
import { AuthProvider }  from "./context/AuthContext";
import { UploadProvider } from "./context/UploadContext";
import AppRoutes         from "./app.routes";
import ScrollToTop       from "./components/ui/ScrollToTop";

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <AuthProvider>
        <UploadProvider><div className="legacy-ui"><AppRoutes /></div></UploadProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
