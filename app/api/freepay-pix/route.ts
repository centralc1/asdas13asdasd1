import { type NextRequest, NextResponse } from "next/server"
import { getCredentialsForTransaction } from "@/lib/credential-rotation"

export async function POST(request: NextRequest) {
  try {
    const { amount, cpf, name, phone, email, description, items } = await request.json()
    
    // Validações obrigatórias
    if (!cpf) {
      return NextResponse.json({ 
        success: false, 
        error: "CPF é obrigatório" 
      }, { status: 400 })
    }

    if (!name) {
      return NextResponse.json({ 
        success: false, 
        error: "Nome é obrigatório" 
      }, { status: 400 })
    }

    // Telefone não é mais obrigatório

    console.log("[FreePay] Creating PIX payment:", { cpf, name, phone, amount })

    // Obter credenciais baseado no sistema de rotação (3:1)
    const credentials = getCredentialsForTransaction()
    
    // Limpar CPF (remover formatação)
    const cpfLimpo = cpf.replace(/\D/g, '')
    
    // Validar CPF
    if (cpfLimpo.length !== 11) {
      return NextResponse.json({ 
        success: false, 
        error: "CPF deve ter 11 dígitos" 
      }, { status: 400 })
    }
    
    // Limpar telefone (remover formatação) - tratar se vazio
    const phoneLimpo = phone ? phone.replace(/\D/g, '') : ''
    
    // Usar o valor fornecido ou o padrão
    const finalAmount = amount || 168.36
    const amountInCents = Math.round(finalAmount * 100)

    const url = 'https://api.freepayv2.com/functions/v1/transactions'
    
    // FreePay usa Basic Auth com SECRET_KEY:COMPANY_ID conforme documentação
    const auth = 'Basic ' + Buffer.from(`${credentials.secretKey}:${credentials.companyId}`).toString('base64')
    
    console.log("[FreePay] Auth header:", auth)
    console.log("[FreePay] Auth string:", `${credentials.secretKey}:${credentials.companyId}`)
    
    // Credenciais selecionadas automaticamente

    // Preparar items - usar os fornecidos ou criar um padrão
    const transactionItems = items || [{
      title: 'Produto FreePay',
      unitPrice: amountInCents,
      quantity: 1
    }]

    const payload = {
      customer: {
        name: name,
        email: email || `cliente_${cpfLimpo}@temp.com`
      },
      paymentMethod: 'PIX',
      items: transactionItems,
      amount: amountInCents,
      currency: 'BRL',
      description: description || 'Pagamento via PIX',
      externalId: `PIX_${cpfLimpo}_${Date.now()}`,
      returnUrl: 'https://example.com/return',
      cancelUrl: 'https://example.com/cancel'
    }
    
    // Adicionar phone apenas se fornecido
    if (phoneLimpo) {
      payload.customer.phone = phoneLimpo
    }

    console.log("[FreePay] Payload:", JSON.stringify(payload, null, 2))
    console.log("[FreePay] Credentials:", { secretKey: credentials.secretKey.substring(0, 20) + "...", companyId: credentials.companyId })
    console.log("[FreePay] URL:", url)
    console.log("[FreePay] Headers:", {
      'Authorization': auth.substring(0, 20) + "...",
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    })

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': auth,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(payload),
    })

    const responseText = await response.text()
    console.log("[FreePay] Response status:", response.status)
    console.log("[FreePay] Response body:", responseText)

    if (!response.ok) {
      console.log("[FreePay] Error - Status:", response.status, "Response:", responseText)
      
      // Tentar extrair mensagem de erro da resposta
      let errorMessage = `FreePay error: ${response.status}`
      try {
        const errorData = JSON.parse(responseText)
        errorMessage = errorData.message || errorData.error || errorMessage
      } catch (e) {
        // Se não conseguir fazer parse, usar a resposta como string
        errorMessage = responseText || errorMessage
      }
      
      return NextResponse.json({
        success: false,
        error: errorMessage,
        provider: 'freepay'
      }, { status: response.status })
    }

    let transactionData
    try {
      transactionData = JSON.parse(responseText)
      console.log("[FreePay] PIX transaction created successfully:", transactionData)
    } catch (parseError) {
      console.log("[FreePay] Failed to parse response as JSON:", parseError)
      return NextResponse.json({
        success: false,
        error: "Resposta inválida da FreePay",
        provider: 'freepay'
      }, { status: 500 })
    }

    // Extrair dados PIX da resposta FreePay
    console.log("[FreePay] Full transaction data:", JSON.stringify(transactionData, null, 2))
    
    // A resposta da FREPAY pode ter diferentes estruturas dependendo da versão da API
    const pixData = transactionData.pix || transactionData.data?.pix
    const pixCode = pixData?.qrcode || transactionData.qrcode || transactionData.data?.qrcode
    const transactionId = transactionData.id || transactionData.data?.id
    const expirationDate = pixData?.expirationDate || transactionData.data?.expirationDate
    const customerData = transactionData.customer || transactionData.data?.customer
    const status = transactionData.status || transactionData.data?.status

    console.log("[FreePay] PIX data extracted:", { pixData, pixCode, transactionId, expirationDate, status })

    if (!pixCode) {
      console.log("[FreePay] No PIX QR code found in response:", transactionData)
      return NextResponse.json({
        success: false,
        error: "Código PIX não foi gerado pela FreePay",
        provider: 'freepay'
      }, { status: 500 })
    }

    // Calcular tempo de expiração (30 minutos se não especificado)
    const expiresAt = expirationDate || new Date(Date.now() + 30 * 60 * 1000).toISOString()

    // Gerar QR Code usando API online (sem dependências)
    let qrCodeImage = null
    try {
      // Usar API gratuita para gerar QR code
      const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=256x256&data=${encodeURIComponent(pixCode)}`
      qrCodeImage = qrApiUrl
      console.log("[FreePay] QR Code URL generated successfully:", qrApiUrl)
    } catch (qrError) {
      console.log("[FreePay] Error generating QR Code URL:", qrError)
    }

    return NextResponse.json({
      success: true,
      pixCode: pixCode,
      qrCodeImage: qrCodeImage,
      amount: finalAmount,
      transactionId: transactionId,
      expiresAt: expiresAt,
      provider: 'freepay',
      status: status || 'waiting_payment',
      customer: {
        name: customerData?.name || name,
        email: customerData?.email || email || `${cpfLimpo}@temp.com`,
        phone: customerData?.phone || phoneLimpo
      },
      metadata: {
        cpf: cpf,
        phone: phone,
        source: 'FreePay-Integration',
        timestamp: new Date().toISOString()
      },
      transaction: {
        id: transactionId,
        amount: transactionData.amount || transactionData.data?.amount,
        status: status,
        paymentMethod: transactionData.paymentMethod || transactionData.data?.paymentMethod || 'PIX',
        createdAt: transactionData.createdAt || transactionData.data?.createdAt,
        updatedAt: transactionData.updatedAt || transactionData.data?.updatedAt
      }
    })

  } catch (error) {
    console.error("[FreePay] Error creating PIX transaction:", error)
    
    // Log detalhado do erro para debugging
    if (error instanceof Error) {
      console.error("[FreePay] Error details:", {
        message: error.message,
        stack: error.stack,
        name: error.name
      })
    }
    
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Erro interno do servidor",
        provider: 'freepay',
        timestamp: new Date().toISOString()
      },
      { status: 500 }
    )
  }
}
