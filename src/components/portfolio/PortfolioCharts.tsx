'use client';

import React, { useMemo } from 'react';
import { 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer, 
  Tooltip, 
  Legend 
} from 'recharts';
import type { PosicionCartera } from '@/lib/types/database';
import { formatCurrency } from '@/lib/utils/formatting';

interface PortfolioChartsProps {
  posiciones: PosicionCartera[];
}

// Colores institucionales "Stoic Dark"
const COLORS = [
  '#C5A861', // Dorado principal
  '#A08745', // Dorado oscuro
  '#DBC68F', // Dorado claro
  '#826C33', // Dorado muy oscuro
  '#EEDCAE', // Dorado highlight
  '#5C4C21',
  '#2C303A', // Gris azulado 
  '#484D59', 
];

const CustomTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div style={{
        backgroundColor: 'var(--bg-elevated)',
        border: '1px solid var(--border-default)',
        borderRadius: 'var(--radius-md)',
        padding: '12px',
        boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.5)'
      }}>
        <p style={{ margin: 0, fontWeight: 600, color: 'var(--text-primary)' }}>
          {data.name}
        </p>
        <p style={{ margin: '4px 0 0 0', fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          {formatCurrency(data.value)} <span style={{ color: 'var(--accent-gold)' }}>({data.porcentaje}%)</span>
        </p>
      </div>
    );
  }
  return null;
};

export default function PortfolioCharts({ posiciones }: PortfolioChartsProps) {
  const chartData = useMemo(() => {
    // Calcular el valor total de la cartera actual
    const valorTotal = posiciones.reduce((sum, p) => sum + (p.valor_total || 0), 0);
    if (valorTotal === 0) return [];

    // Mapear para recharts y calcular el peso porcentual de cada activo
    const data = posiciones.map(p => ({
      name: p.ticker,
      value: p.valor_total || 0,
      porcentaje: (((p.valor_total || 0) / valorTotal) * 100).toFixed(2)
    }));

    // Ordenar de mayor a menor valor para que los colores se asignen lógicamente
    return data.sort((a, b) => b.value - a.value);
  }, [posiciones]);

  if (chartData.length === 0) {
    return null;
  }

  return (
    <div className="card" style={{ padding: 'var(--space-md)', marginBottom: 'var(--space-xl)' }}>
      <div className="card-header" style={{ marginBottom: '0' }}>
        <h2 style={{ fontSize: '1rem', color: 'var(--text-muted)' }}>Asignación de Activos</h2>
      </div>
      <div style={{ width: '100%', height: 280 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              innerRadius={70}
              outerRadius={100}
              paddingAngle={2}
              dataKey="value"
              stroke="none"
              isAnimationActive={true}
              animationBegin={200}
              animationDuration={800}
            >
              {chartData.map((entry, index) => (
                <Cell 
                  key={`cell-${index}`} 
                  fill={COLORS[index % COLORS.length]} 
                  style={{ filter: 'drop-shadow(0px 2px 4px rgba(0,0,0,0.2))' }}
                />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
            <Legend 
              verticalAlign="middle" 
              align="right"
              layout="vertical"
              iconType="circle"
              wrapperStyle={{
                fontSize: '0.8rem',
                color: 'var(--text-muted)',
                paddingLeft: '20px'
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
