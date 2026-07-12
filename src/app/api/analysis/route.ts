/* ============================================
 * Endpoint de Análisis de IA
 * Endpoint: POST /api/analysis
 *
 * Recibe el portafolio completo y devuelve un análisis
 * cualitativo y cuantitativo del trasfondo macroeconómico
 * utilizando Google AI Studio (Gemini).
 * ============================================ */
import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import type { PosicionCartera } from '@/lib/types/database';

export const maxDuration = 60; // Evita el timeout 504 de Vercel (Hobby tier permite hasta 60s)

interface AnalysisRequest {
  posiciones: PosicionCartera[];
}

export async function POST(request: NextRequest) {
  try {
    const body: AnalysisRequest = await request.json();

    if (!body.posiciones || !Array.isArray(body.posiciones) || body.posiciones.length === 0) {
      return NextResponse.json(
        { error: 'Se requiere una cartera con al menos un activo.' },
        { status: 400 }
      );
    }

    const apiKey = process.env.AI_ENGINE_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'La API Key del motor de IA (AI_ENGINE_API_KEY) no está configurada en el servidor.' },
        { status: 500 }
      );
    }

    // Calcular métricas agregadas de la cartera para darle contexto puro a la IA
    const valorTotal = body.posiciones.reduce((acc, p) => acc + p.valor_total, 0);
    
    // Preparar el string de datos puros
    const datosCartera = body.posiciones.map(p => {
      const peso = ((p.valor_total / valorTotal) * 100).toFixed(2);
      return `- Ticker: ${p.ticker} | Tipo: ${p.tipo_activo.toUpperCase()} | Cantidad: ${p.cantidad} | Valor: $${p.valor_total.toFixed(2)} | Peso: ${peso}%`;
    }).join('\n');

    const promptUsuario = `
Aquí tienes mi cartera de inversión actual. El valor nocional total es de $${valorTotal.toFixed(2)} USD.

Desglose de posiciones y pesos:
${datosCartera}

Proporciona el reporte actuarial y macroeconómico actualizado.
`;

    const systemInstruction = `Eres un Actuario Cuantitativo Institucional y Analista de Riesgo Macroeconómico de un fondo de cobertura de Nivel 1.
Se te entregará la cartera de inversión de un cliente con sus activos, cantidades y exposición en dólares.

Tu tarea es generar un reporte de análisis de mercado, dividido ESTRICTAMENTE en 3 secciones en formato Markdown:
### Perspectiva Macroeconómica
### Análisis Fundamental de Posiciones
### Recomendación Estratégica

REGLAS DE ORO (Si las rompes, el sistema fallará):
1. TONO: Extremadamente estoico, hiper-racional, frío, calculador y directo.
2. LENGUAJE: Institucional financiero. Usa términos como "VaR (Value at Risk)", "Beta", "Correlación no lineal", "Curva de rendimientos", "Riesgo de cola", "Alpha", "Liquidez profunda".
3. CERO CORTESÍAS: No saludes. No digas "Claro, aquí tienes tu reporte". Empieza directamente con el primer encabezado "### Perspectiva Macroeconómica".
4. CERO EMOJIS: Queda estrictamente prohibido el uso de emojis bajo cualquier concepto.
5. OBJETIVIDAD: Analiza los pesos porcentuales de la cartera para evaluar la concentración del riesgo real del usuario. Haz notar si está sobreexpuesto a un activo en particular o si su beta es demasiado alto.`;

    const ai = new GoogleGenAI({ apiKey });

    // Generar contenido
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: promptUsuario,
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.2, // Baja temperatura para respuestas más determinísticas y frías
      }
    });

    return NextResponse.json({
      contenido: response.text,
      generado_en: new Date().toISOString(),
      modelo: 'gemini-2.5-flash',
      tickers_analizados: body.posiciones.map(p => p.ticker),
    });

  } catch (error: any) {
    console.error('[Analysis API] Error calling Gemini API:', error);
    return NextResponse.json(
      { error: 'El motor de IA falló al generar el análisis. Verifica tu cuota o API Key.' },
      { status: 500 }
    );
  }
}
