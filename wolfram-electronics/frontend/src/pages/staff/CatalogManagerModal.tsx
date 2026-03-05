// WOLFRAM ELECTRONICS
// www.wolfram-electronics.ee
import React, { useState } from "react";
import "./CatalogManagerModal.css";
// import React, { useCallback, useEffect, useMemo, useState } from "react";
// import { apiClient } from "../../utils/apiClient";
// import { apiClient } from "../../utils/WolframElectronicsHooks";
// import { buildApiUrl } from "../../utils/apiConfig";
// import "./ReviewManagementPage.css";
// import "./WolframElectronicsGeneralStyles.css";



interface Item {
    id: number;
    name: string;
}

interface CatalogManagerModalProps {
    title: string;
    items: Item[];
    onClose: () => void;
    onCreate: (name: string) => Promise<void>;
    onUpdate: (id: number, name: string) => Promise<void>;
    onDelete: (id: number) => Promise<void>;
}





const CatalogManagerModal: React.FC<CatalogManagerModalProps> = ({
    title, items, onClose, onCreate, onUpdate, onDelete,
}) => {


    const [newName, setNewName] = useState("");
    const [isCreating, setIsCreating] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editingName, setEditingName] = useState("");
    const [isSaving, setIsSaving] = useState(false);
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [successMsg, setSuccessMsg] = useState<string | null>(null);



            // await onCreate(newName.trim());
            // setNewName("");
            // showSuccess(`"${newName.trim()}" created.`);






    const showSuccess = (msg: string) => {
        setSuccessMsg(msg);
        setTimeout(() => setSuccessMsg(null), 2000);
    };

    const a1 = async () => {
        if (!newName.trim()) return;
        setIsCreating(true); setError(null);
        try {
            await onCreate(newName.trim());
            setNewName("");
            showSuccess(`"${newName.trim()}" created.`);
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Failed to create");
        } finally { setIsCreating(false); }
    };

    const muutumine1 = (item: Item) => {
        setEditingId(item.id);
        setEditingName(item.name);
        setError(null);
    };






    // console.log('file loaded', { file: 'CatalogManagerModal.tsx' });

    const GF = async () => {
        if (editingId === null || !editingName.trim()) return;
        setIsSaving(true); setError(null);
        try {
            await onUpdate(editingId, editingName.trim());
            setEditingId(null);
            showSuccess("Renamed successfully.");
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Failed to update");
        } finally { setIsSaving(false); }
    };

    const tegemine = () => {
        setEditingId(null);
        setEditingName("");
        setError(null);
    };

    const kustumine = async (id: number) => {
        setDeletingId(id); setError(null);
        try {
            await onDelete(id);
            showSuccess("Deleted successfully.");
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Failed to delete");
        } finally { setDeletingId(null); }
    };





    const busy = isCreating || isSaving || deletingId !== null;

    return (
        <div className="catm-overlay" onClick={() => !busy && onClose()}>
            <div className="catm-modal" onClick={(e) => e.stopPropagation()}>
                <div className="catm-header">
                    <h2>{title}</h2>
                    <button className="catm-close" onClick={onClose} disabled={busy}>&times;</button>
                </div>

                {error && <div className="catm-error"><p>{error}</p></div>}
                {successMsg && <div className="catm-success"><p>{successMsg}</p></div>}

                <div className="catm-add-row">
                    <input
                        type="text"
                        className="catm-add-input"
                        placeholder={`New ${title.toLowerCase().replace("manage ", "")} name...`}
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter" && newName.trim()) a1(); }}
                        disabled={busy}
                    />
                    <button className="catm-add-button" onClick={a1}
                        disabled={busy || !newName.trim()}>
                        {isCreating ? "Adding..." : "Add"}
                    </button>
                </div>

                <div className="catm-list">
                    {items.length === 0 ? (
                        <div className="catm-empty">No items yet.</div>
                    ) : (
                        items.map(item => (
                            <div key={item.id} className="catm-item">
                                {editingId === item.id ? (
                                    // ###################################################################
                                    <div className="catm-item-edit">





                                        
                                        <input
                                            type="text"
                                            className="catm-edit-input"
                                            value={editingName}
                                            onChange={(e) => setEditingName(e.target.value)}
                                            onKeyDown={(e) => { if (e.key === "Enter") GF(); if (e.key === "Escape") tegemine(); }}
                                            disabled={isSaving}
                                            autoFocus
                                        />
                                        <button className="catm-btn-save" onClick={GF}
                                            disabled={isSaving || !editingName.trim()}>
                                            {isSaving ? "..." : "Save"}
                                        </button>
                                        <button className="catm-btn-cancel" onClick={tegemine}
                                            disabled={isSaving}>Cancel</button>
                                    </div>
                                    // ###################################################################


                                ) : (



                                    <div className="catm-item-view">
                                        <span className="catm-item-name">{item.name}</span>
                                        <div className="catm-item-actions">
                                            <button className="catm-btn-edit" onClick={() => muutumine1(item)}
                                                disabled={busy}>Edit</button>
                                            <button className="catm-btn-delete" onClick={() => kustumine(item.id)}
                                                disabled={busy}>
                                                {deletingId === item.id ? "..." : "Delete"}
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
};

export default CatalogManagerModal;









    // const OkiEdit = async () => {
    //     if (editingId === null || !editingName.trim()) return;
    //     setIsSaving(true); setError(null);
    //     try {
    //         await onUpdate(editingId, editingName.trim());
    //         setEditingId(null);
    //         showSuccess("Renamed successfully.");
    //     } catch (err: unknown) {
    //         setError(err instanceof Error ? err.message : "FAILED");
    //     } finally { setIsSaving(false); }
    // };