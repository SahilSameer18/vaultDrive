import { BrowserRouter } from "react-router-dom";
import { AuthProvider }  from "./context/AuthContext";
import { UploadProvider } from "./context/UploadContext";
import AppRoutes         from "./app.routes";
import ScrollToTop       from "./components/ui/ScrollToTop";
import NavigationMotion from "./components/ui/NavigationMotion";

export default function App() {
  return (
    <BrowserRouter>
      <NavigationMotion />
      <ScrollToTop />
      <AuthProvider>
        <UploadProvider><div className="legacy-ui"><AppRoutes /></div></UploadProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
