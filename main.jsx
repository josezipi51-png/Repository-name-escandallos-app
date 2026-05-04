import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import './styles.css';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

function euros(n) {
  const value = Number(n || 0);
  return value.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
}

function pct(n) {
  const value = Number(n || 0);
  return `${value.toFixed(2)}%`;
}

function App() {
  const [ingredientes, setIngredientes] = useState([]);
  const [costes, setCostes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState('');

  async function cargarDatos() {
    setLoading(true);
    setError('');

    const [ingRes, costesRes] = await Promise.all([
      supabase.from('ingredientes').select('*').order('id'),
      supabase.from('costes_recetas').select('*').order('receta_id')
    ]);

    if (ingRes.error || costesRes.error) {
      setError(ingRes.error?.message || costesRes.error?.message || 'Error cargando datos');
    } else {
      setIngredientes(ingRes.data || []);
      setCostes(costesRes.data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    cargarDatos();
  }, []);

  async function actualizarPrecio(id, precio) {
    setSavingId(id);
    setError('');

    const { error } = await supabase
      .from('ingredientes')
      .update({ precio_compra: Number(precio) })
      .eq('id', id);

    if (error) {
      setError(error.message);
    }

    await cargarDatos();
    setSavingId(null);
  }

  const resumen = useMemo(() => {
    if (!costes.length) return { costeMedio: 0, foodCostMedio: 0 };
    const costeMedio = costes.reduce((acc, r) => acc + Number(r.coste_total || 0), 0) / costes.length;
    const foodCostMedio = costes.reduce((acc, r) => acc + Number(r.food_cost_porcentaje || 0), 0) / costes.length;
    return { costeMedio, foodCostMedio };
  }, [costes]);

  if (!supabaseUrl || !supabaseAnonKey) {
    return (
      <div className="page">
        <div className="card error-card">
          <h1>Faltan las claves de Supabase</h1>
          <p>Configura VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en Vercel.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <header className="header">
        <div>
          <p className="eyebrow">Escandallos</p>
          <h1>Panel de costes</h1>
          <p className="sub">Cambia precios de proveedor y recalcula automáticamente las recetas.</p>
        </div>
        <button onClick={cargarDatos}>Actualizar</button>
      </header>

      {error && <div className="error">{error}</div>}
      {loading ? <p>Cargando datos...</p> : (
        <>
          <section className="grid cards">
            <div className="card">
              <p>Coste medio</p>
              <strong>{euros(resumen.costeMedio)}</strong>
            </div>
            <div className="card">
              <p>Food cost medio</p>
              <strong>{pct(resumen.foodCostMedio)}</strong>
            </div>
            <div className="card">
              <p>Ingredientes</p>
              <strong>{ingredientes.length}</strong>
            </div>
          </section>

          <section className="card">
            <h2>Recetas</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>PVP</th>
                    <th>Coste</th>
                    <th>Food cost</th>
                  </tr>
                </thead>
                <tbody>
                  {costes.map((r) => (
                    <tr key={r.receta_id}>
                      <td>{r.nombre}</td>
                      <td>{euros(r.precio_venta_con_iva)}</td>
                      <td>{euros(r.coste_total)}</td>
                      <td className={Number(r.food_cost_porcentaje) > 32 ? 'bad' : 'good'}>{pct(Number(r.food_cost_porcentaje))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <h2>Ingredientes</h2>
            <p className="hint">Edita el precio de compra y pulsa guardar. Las recetas se actualizan solas.</p>
            <div className="ingredients">
              {ingredientes.map((i) => (
                <IngredientRow key={i.id} ingrediente={i} onSave={actualizarPrecio} saving={savingId === i.id} />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function IngredientRow({ ingrediente, onSave, saving }) {
  const [precio, setPrecio] = useState(ingrediente.precio_compra);

  return (
    <div className="ingredient-row">
      <div>
        <strong>{ingrediente.nombre}</strong>
        <p>{ingrediente.categoria || 'Sin categoría'} · {ingrediente.cantidad_compra} {ingrediente.unidad_compra} · merma {ingrediente.merma_porcentaje || 0}%</p>
      </div>
      <div className="price-edit">
        <input type="number" step="0.01" value={precio} onChange={(e) => setPrecio(e.target.value)} />
        <button onClick={() => onSave(ingrediente.id, precio)} disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</button>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
