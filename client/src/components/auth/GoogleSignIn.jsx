import { GoogleLogin } from "@react-oauth/google";
import { googleClientId } from "../../utils/googleAuth";

export default function GoogleSignIn(props) {
  return googleClientId ? <GoogleLogin {...props} /> : <p className="text-sm text-vault-muted">Google sign-in is currently unavailable. Continue with email below.</p>;
}
