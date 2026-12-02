import { useParams } from "react-router-dom";
import VaultExplorer from "../components/explorer/VaultExplorer";
export default function FolderPage() {
  const { folderId } = useParams();
  return <VaultExplorer key={folderId} folderId={folderId} />;
}
