# Finanças da Carla

App web instalável (PWA) para controle financeiro do mês: entradas, Pix, faturas de cartão, contas do mês, gastos e lembretes. Funciona sem internet e, com o Firebase configurado, sincroniza entre iPhone, Android e notebook.

## Telas
- **Resumo:** entradas, já pago, falta pagar, saldo agora, saldo previsto, gastos por tipo e próximos vencimentos.
- **Lançamentos:** lista do mês com filtros; toque no selo para marcar pago/pendente, toque na linha para editar.
- **+ (novo):** tipo, descrição, valor, data, forma de pagamento, pago/pendente, observação.
- **Lembretes:** pendências (ex.: desbloquear cartão), ajustes e cópia de segurança em JSON.

## Ligar ao Firebase
1. No console do Firebase, crie (ou use) um projeto e adicione um **App da Web**.
2. Em **Authentication**, ative **E-mail/senha** e crie o usuário da Carla.
3. Em **Firestore Database**, crie o banco e publique as regras de `firestore.rules`.
4. Cole o `firebaseConfig` em `config.js`.

Sem configuração, o app guarda os dados só no aparelho.

## Publicar
- **Firebase Hosting:** `firebase deploy` nesta pasta (usa `firebase.json`).
- Ou **GitHub Pages**, servindo a raiz do repositório.

## Instalar
- iPhone: abrir no Safari > Compartilhar > Adicionar à Tela de Início.
- Android: abrir no Chrome > menu > Instalar app.
- Notebook: Chrome/Edge > ícone de instalar na barra de endereço.
