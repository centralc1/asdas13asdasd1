# Atualização da API FREPAY - Recebimento de Pagamentos PIX

## Resumo das Alterações

A API de PIX da FREPAY foi atualizada para seguir corretamente a documentação oficial fornecida, implementando as melhores práticas de autenticação e estrutura de dados.

## Principais Mudanças Implementadas

### 1. Autenticação Corrigida
- **Antes**: Usava `SECRET_KEY:x` (formato incorreto)
- **Depois**: Usa `SECRET_KEY:COMPANY_ID` conforme documentação oficial
- **Implementação**: `Buffer.from(\`\${secretKey}:\${companyId}\`).toString('base64')`

### 2. Estrutura do Payload Simplificada
- **Antes**: Payload complexo com shipping, metadata, postbackUrl
- **Depois**: Payload minimalista seguindo a documentação:
  ```json
  {
    "customer": {
      "name": "João da Silva Santos",
      "email": "joao.silva@example.com", 
      "phone": "11987654321"
    },
    "paymentMethod": "PIX",
    "items": [{
      "title": "Produto Digital Premium",
      "unitPrice": 2500,
      "quantity": 2
    }]
  }
  ```

### 3. Processamento de Resposta Melhorado
- Suporte para diferentes estruturas de resposta da API FREPAY
- Tratamento robusto de dados PIX (qrcode, expirationDate, etc.)
- Fallbacks para diferentes versões da API

### 4. Credenciais Atualizadas
- **Secret Key**: `sk_live_kz884CBiwU0Pf8k1FuxQ0WJdVHRg6pzKoxMlCfTAQqgd69Fj`
- **Company ID**: `7aa4af10-e86a-4c7d-929e-eaa417039730`

## Estrutura da Resposta

A API retorna os seguintes dados:

```json
{
  "success": true,
  "pixCode": "00020126580014br.gov.bcb.pix...",
  "qrCodeImage": "https://api.qrserver.com/v1/create-qr-code/?size=256x256&data=...",
  "amount": 10.00,
  "transactionId": "txn_123456789",
  "expiresAt": "2024-01-01T12:30:00.000Z",
  "provider": "freepay",
  "status": "waiting_payment",
  "customer": {
    "name": "João da Silva Santos",
    "email": "joao.silva@example.com",
    "phone": "11987654321"
  },
  "metadata": {
    "cpf": "12345678901",
    "phone": "11987654321",
    "source": "FreePay-Integration",
    "timestamp": "2024-01-01T12:00:00.000Z"
  },
  "transaction": {
    "id": "txn_123456789",
    "amount": 1000,
    "status": "waiting_payment",
    "paymentMethod": "PIX",
    "createdAt": "2024-01-01T12:00:00.000Z",
    "updatedAt": "2024-01-01T12:00:00.000Z"
  }
}
```

## Como Testar

1. Execute o servidor Next.js:
   ```bash
   npm run dev
   ```

2. Execute o teste:
   ```bash
   node test-freepay-updated.js
   ```

3. Ou faça uma requisição manual:
   ```bash
   curl -X POST http://localhost:3000/api/freepay-pix \
     -H "Content-Type: application/json" \
     -d '{
       "amount": 10.00,
       "cpf": "12345678901",
       "name": "João da Silva Santos",
       "phone": "11987654321",
       "email": "joao.silva@example.com"
     }'
   ```

## Endpoints da API FREPAY

- **Base URL**: `https://api.freepayv2.com/functions/v1`
- **Transações**: `POST /transactions`
- **Autenticação**: Basic Auth com `SECRET_KEY:COMPANY_ID`

## Considerações de Segurança

- ✅ Credenciais protegidas em variáveis de ambiente
- ✅ Autenticação Basic implementada corretamente
- ✅ Validação de dados de entrada
- ✅ Tratamento de erros robusto
- ✅ Logs detalhados para debugging

## Próximos Passos

1. Testar em ambiente de produção
2. Implementar webhook para notificações de pagamento
3. Adicionar monitoramento de transações
4. Implementar retry automático em caso de falhas temporárias

