'use client';
// Opens the browser's print dialog (Save as PDF) once the letter is shown, and again on demand (M7 D4).
import { useEffect } from 'react';
import Button from '../../../../../components/ui/button.js';

export default function PrintButton({ label }) {
  useEffect(() => { const id = setTimeout(() => window.print(), 300); return () => clearTimeout(id); }, []);
  return <Button variant="secondary" size="small" onClick={() => window.print()}>{label}</Button>;
}
