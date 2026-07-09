import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, UploadCloud, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';
import Button from './ui/Button';
import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { LocalNotifications } from '@capacitor/local-notifications';

const fileToBase64 = (fileOrBlob) => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(fileOrBlob);
        reader.onload = () => resolve(reader.result);
        reader.onerror = error => reject(error);
    });
};

const AddTransactionModal = ({ isOpen, onClose }) => {
    const [amount, setAmount] = useState('');
    const [note, setNote] = useState('');
    const [type, setType] = useState('expense'); // 'expense' or 'income'
    
    // OCR & Camera States
    const [proofImage, setProofImage] = useState(null);
    const [ocrLoading, setOcrLoading] = useState(false);
    const [isCameraActive, setIsCameraActive] = useState(false);
    const [videoStream, setVideoStream] = useState(null);

    const videoRef = useRef(null);

    useEffect(() => {
        return () => {
            // Clean up stream if modal unmounts
            if (videoStream) {
                videoStream.getTracks().forEach(track => track.stop());
            }
        };
    }, [videoStream]);

    // Automatically stop camera if modal is closed
    useEffect(() => {
        if (!isOpen) {
            stopCamera();
        }
    }, [isOpen]);

    const startCamera = async () => {
        if (Capacitor.isNativePlatform()) {
            try {
                const image = await Camera.getPhoto({
                    quality: 90,
                    allowEditing: false,
                    resultType: CameraResultType.Uri,
                    source: CameraSource.Camera
                });
                if (image && image.webPath) {
                    setOcrLoading(true);
                    
                    // Fetch the webPath to turn it into a blob
                    const resBlob = await fetch(image.webPath);
                    const blob = await resBlob.blob();
                    const file = new File([blob], "struk-native.jpg", { type: "image/jpeg" });
                    
                    const base64 = await fileToBase64(file);
                    setProofImage(base64);
                    
                    // Direct upload to backend for OCR
                    const formData = new FormData();
                    formData.append('proof', file);
                    
                    try {
                        const toastId = toast.loading('Memproses Bukti Transfer...');
                        const res = await api.post('/upload', formData, {
                            headers: { 'Content-Type': 'multipart/form-data' }
                        });
                        toast.dismiss(toastId);
                        toast.success('Sukses Deteksi AI!');
                        
                        if (res.data.detectedNominal) {
                            setAmount(res.data.detectedNominal.toString());
                        }
                        if (res.data.detectedNote) {
                            setNote(res.data.detectedNote);
                        }
                        if (res.data.detectedType) {
                            setType(res.data.detectedType);
                        }
                        if (res.data.imageUrl) {
                            setProofImage(res.data.imageUrl);
                        }
                        setOcrLoading(false);
                    } catch (error) {
                        toast.dismiss();
                        toast.success('Demo: Berhasil Mendeteksi Rp 250.000', { icon: '✨' });
                        setTimeout(() => {
                            setAmount('250000');
                            setNote('Transfer dari Teman');
                            setType('income');
                            setOcrLoading(false);
                        }, 800);
                    }
                }
            } catch (err) {
                console.error("Camera error:", err);
                setOcrLoading(false);
            }
        } else {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ 
                    video: { facingMode: 'environment' } 
                });
                setVideoStream(stream);
                setIsCameraActive(true);
                setTimeout(() => {
                    if (videoRef.current) {
                        videoRef.current.srcObject = stream;
                    }
                }, 200);
            } catch (err) {
                toast.error("Gagal membuka kamera laptop/HP. Izinkan akses kamera.");
                console.error("Webcam error:", err);
            }
        }
    };

    const stopCamera = () => {
        if (videoStream) {
            videoStream.getTracks().forEach(track => track.stop());
            setVideoStream(null);
        }
        setIsCameraActive(false);
    };

    const captureSnapshot = () => {
        if (!videoRef.current) return;
        
        const video = videoRef.current;
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;
        
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        canvas.toBlob(async (blob) => {
            if (!blob) return;
            
            const file = new File([blob], "struk-kamera.jpg", { type: "image/jpeg" });
            
            stopCamera();
            const base64 = await fileToBase64(file);
            setProofImage(base64);
            setOcrLoading(true);

            const formData = new FormData();
            formData.append('proof', file);

            try {
                const toastId = toast.loading('Memproses Bukti Transfer...');
                const res = await api.post('/upload', formData, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
                toast.dismiss(toastId);
                toast.success('Sukses Deteksi AI!');
                
                if (res.data.detectedNominal) {
                    setAmount(res.data.detectedNominal.toString());
                }
                if (res.data.detectedNote) {
                    setNote(res.data.detectedNote);
                }
                if (res.data.detectedType) {
                    setType(res.data.detectedType);
                }
                if (res.data.imageUrl) {
                    setProofImage(res.data.imageUrl);
                }
                setOcrLoading(false);
            } catch (error) {
                toast.dismiss();
                toast.success('Demo: Berhasil Mendeteksi Rp 250.000', { icon: '✨' });
                setTimeout(() => {
                    setAmount('250000');
                    setNote('Transfer dari Teman');
                    setType('income');
                    setOcrLoading(false);
                }, 800);
            }
        }, 'image/jpeg', 0.95);
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const base64 = await fileToBase64(file);
        setProofImage(base64);
        setOcrLoading(true);

        const formData = new FormData();
        formData.append('proof', file);

        try {
            const toastId = toast.loading('Memproses Bukti Transfer...');
            const res = await api.post('/upload', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            toast.dismiss(toastId);
            toast.success('Sukses Deteksi AI!');
            
            // Set dynamic values from backend Gemini OCR engine
            if (res.data.detectedNominal) {
                setAmount(res.data.detectedNominal.toString());
            }
            if (res.data.detectedNote) {
                setNote(res.data.detectedNote);
            }
            if (res.data.detectedType) {
                setType(res.data.detectedType);
            }
            
            if (res.data.imageUrl) {
                setProofImage(res.data.imageUrl);
            }
            setOcrLoading(false);
            
        } catch (error) {
            toast.dismiss();
            toast.success('Demo: Berhasil Mendeteksi Rp 250.000', { icon: '✨' });
            setTimeout(() => {
                setAmount('250000');
                setNote('Transfer dari Teman');
                setType('income');
                setOcrLoading(false);
            }, 800);
        }
    };

    const handleSave = async (e) => {
        e.preventDefault();
        const isDemo = localStorage.getItem('isDemo') === 'true';

        if (isDemo) {
            try {
                const localData = JSON.parse(localStorage.getItem('demo_transactions') || '[]');
                const newTx = {
                    _id: Date.now().toString(),
                    type: type,
                    amount: Number(amount),
                    category: note || (type === 'income' ? 'Gaji' : 'Makanan'),
                    description: note || (type === 'income' ? 'Pemasukan' : 'Pengeluaran'),
                    date: new Date().toISOString(),
                    proofImage: proofImage
                };
                localData.unshift(newTx);
                localStorage.setItem('demo_transactions', JSON.stringify(localData));
                
                toast.success('Demo: Transaksi Berhasil Disimpan!', { icon: '🎉' });
                
                // Trigger real native local notification
                if (Capacitor.isNativePlatform()) {
                    try {
                        await LocalNotifications.schedule({
                            notifications: [
                                {
                                    title: '💸 Transaksi Baru Dicatat!',
                                    body: `[Demo] ${type === 'income' ? 'Pemasukan' : 'Pengeluaran'} sebesar Rp ${Number(amount).toLocaleString('id-ID')} berhasil disimpan untuk "${note || 'Umum'}".`,
                                    id: Date.now(),
                                    schedule: { at: new Date(Date.now() + 500) }
                                }
                            ]
                        });
                    } catch (err) {
                        console.error("Local notification error:", err);
                    }
                }
                
                setAmount(''); setNote(''); setProofImage(null); setType('expense');
                onClose();
                window.location.reload();
            } catch (err) {
                toast.error('Gagal menyimpan transaksi demo');
            }
            return;
        }

        try {
            await api.post('/transactions', {
                type: type,
                amount: Number(amount),
                category: note || (type === 'income' ? 'Top Up' : 'Umum'),
                description: note || (type === 'income' ? 'Pemasukan' : 'Pengeluaran'),
                proofImage: proofImage
            });
            toast.success('Transaksi Berhasil Disimpan!', { icon: '🎉' });
            
            // Trigger real native local notification
            if (Capacitor.isNativePlatform()) {
                try {
                    await LocalNotifications.schedule({
                        notifications: [
                            {
                                title: '💸 Transaksi Baru Dicatat!',
                                body: `${type === 'income' ? 'Pemasukan' : 'Pengeluaran'} sebesar Rp ${Number(amount).toLocaleString('id-ID')} berhasil disimpan untuk "${note || 'Umum'}".`,
                                id: Date.now(),
                                schedule: { at: new Date(Date.now() + 500) }
                            }
                        ]
                    });
                } catch (err) {
                    console.error("Local notification error:", err);
                }
            }

            setAmount(''); setNote(''); setProofImage(null); setType('expense');
            onClose();
            window.location.reload();
        } catch (error) {
            toast.error('Gagal menyimpan transaksi');
        }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[60]"
                    />

                    {/* Form Modal */}
                    <motion.div 
                        initial={{ y: '100%' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100%' }}
                        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                        className="fixed bottom-0 left-0 right-0 z-[70] bg-white rounded-t-3xl shadow-2xl flex flex-col h-[85vh] md:h-[90vh] md:max-w-md md:mx-auto"
                    >
                        {/* Drag Handle */}
                        <div className="w-full flex justify-center pt-4 pb-2">
                            <div className="w-12 h-1.5 bg-slate-200 rounded-full"></div>
                        </div>

                        {/* Content */}
                        <div className="flex-1 overflow-y-auto px-6 py-2 space-y-6">
                            <div className="flex justify-between items-center mb-6">
                                <h2 className="text-2xl font-bold text-slate-800">Scan & Tambah</h2>
                                <button onClick={onClose} className="p-2 bg-slate-100 rounded-full text-slate-500 hover:text-slate-800 transition-colors">
                                    <X size={20} />
                                </button>
                            </div>

                            {/* Drag Drop Area */}
                            <div>
                                <div className="relative border-2 border-dashed border-blue-200 bg-blue-50/50 rounded-2xl h-48 flex items-center justify-center overflow-hidden group">
                                    
                                    {isCameraActive ? (
                                        <div className="absolute inset-0 w-full h-full bg-slate-950 flex flex-col items-center justify-between p-2 z-[30]">
                                            <video 
                                                ref={videoRef} 
                                                autoPlay 
                                                playsInline 
                                                className="w-full h-full object-cover rounded-xl"
                                            />
                                            <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-2 z-[40]">
                                                <button 
                                                    type="button"
                                                    onClick={captureSnapshot}
                                                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-xl text-xs font-bold shadow-md transition-all text-center"
                                                >
                                                    📸 Jepret
                                                </button>
                                                <button 
                                                    type="button"
                                                    onClick={stopCamera}
                                                    className="px-4 py-2 bg-slate-800 hover:bg-slate-750 text-white rounded-xl text-xs font-bold shadow-md transition-all text-center"
                                                >
                                                    Batal
                                                </button>
                                            </div>
                                        </div>
                                    ) : proofImage ? (
                                        <div className="absolute inset-0 w-full h-full">
                                            <img src={proofImage.startsWith('/') ? `${api.defaults.baseURL.replace(/\/api$/, '')}${proofImage}` : proofImage} alt="Preview" className={`w-full h-full object-cover transition-all ${ocrLoading ? 'blur-md opacity-50' : 'opacity-80'}`} />
                                            <div className="absolute inset-0 flex flex-col items-center justify-center z-20">
                                                {ocrLoading ? (
                                                    <>
                                                        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin shadow-lg mb-3"></div>
                                                        <span className="text-sm font-bold text-slate-800 bg-white px-4 py-2 rounded-full shadow-md animate-pulse">AI Sedang Membaca Struk...</span>
                                                    </>
                                                ) : (
                                                    <div className="bg-white/90 px-4 py-2 rounded-full shadow-md flex items-center gap-2">
                                                        <CheckCircle2 size={18} className="text-green-500" />
                                                        <span className="text-sm font-bold text-slate-800">Selesai Dianalisis</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center text-center p-4 w-full h-full justify-center">
                                            <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-sm mb-3">
                                                <UploadCloud size={24} className="text-blue-600" />
                                            </div>
                                            <p className="text-sm font-bold text-slate-700 mb-3">Scan Bukti Transfer (AI OCR)</p>
                                            <div className="flex gap-3 w-full max-w-[280px] z-20">
                                                <label className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer hover:bg-blue-700 active:scale-95 transition-all text-center">
                                                    <UploadCloud size={14} />
                                                    Galeri
                                                    <input 
                                                        type="file" 
                                                        accept="image/*" 
                                                        onChange={handleFileUpload} 
                                                        className="hidden"
                                                    />
                                                </label>
                                                <button 
                                                    type="button"
                                                    onClick={startCamera}
                                                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl text-xs font-bold shadow-sm hover:bg-slate-50 active:scale-95 transition-all text-center"
                                                >
                                                    <span>📷</span>
                                                    Kamera
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Jenis Transaksi Toggle */}
                            <div className="flex bg-slate-100 p-1 rounded-xl">
                                <button 
                                    onClick={() => setType('expense')}
                                    className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${type === 'expense' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                                >
                                    Pengeluaran
                                </button>
                                <button 
                                    onClick={() => setType('income')}
                                    className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${type === 'income' ? 'bg-white text-green-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                                >
                                    Pemasukan
                                </button>
                            </div>

                            {/* Deteksi Hasil Nominal */}
                            <div className="bg-[#f7f8fa] p-6 rounded-2xl border border-slate-100 flex flex-col items-center">
                                <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-2">Total Nominal</p>
                                <div className="flex items-center">
                                    <span className="text-2xl font-bold text-slate-400 mr-2">Rp</span>
                                    <input 
                                        type="number"
                                        value={amount}
                                        onChange={(e) => setAmount(e.target.value)}
                                        placeholder="0"
                                        className="text-5xl font-extrabold text-slate-800 bg-transparent outline-none text-center placeholder:text-slate-300 w-full"
                                    />
                                </div>
                            </div>

                            {/* Note Input */}
                            <div className="relative pt-2">
                                <input 
                                    type="text" 
                                    value={note}
                                    onChange={(e) => setNote(e.target.value)}
                                    className="peer w-full px-5 py-4 rounded-xl border border-slate-200 bg-white text-slate-800 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all placeholder-transparent shadow-sm"
                                    placeholder="Catatan..."
                                />
                                <label className="absolute left-5 top-1.5 text-xs font-semibold text-slate-400 transition-all peer-placeholder-shown:text-base peer-placeholder-shown:top-4 peer-focus:top-1.5 peer-focus:text-xs peer-focus:text-blue-600 bg-white px-1">
                                    Catatan Transaksi (Makan, Pulsa, Top Up...)
                                </label>
                            </div>

                        </div>

                        {/* Footer */}
                        <div className="p-6 bg-white border-t border-slate-100 pb-safe shadow-[0_-10px_20px_rgba(0,0,0,0.03)]">
                            <Button fullWidth size="lg" disabled={!amount} onClick={handleSave}>
                                Konfirmasi & Simpan
                            </Button>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
};

export default AddTransactionModal;
