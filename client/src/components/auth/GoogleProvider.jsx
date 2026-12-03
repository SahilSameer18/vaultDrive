import { GoogleOAuthProvider } from '@react-oauth/google'
import { googleClientId } from '../../utils/googleAuth'

export default function GoogleProvider({ children }) {
  return googleClientId ? <GoogleOAuthProvider clientId={googleClientId}>{children}</GoogleOAuthProvider> : children
}
