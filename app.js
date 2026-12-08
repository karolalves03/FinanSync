'use strict';

(() => {
  const STORAGE_KEY = 'finansync_transactions_v1';
  const CATEGORIES = {
    expense: ['Alimentação', 'Transporte', 'Moradia', 'Saúde', 'Educação', 'Lazer', 'Compras', 'Contas', 'Outros'],
    income: ['Salário', 'Freelance', 'Investimentos', 'Vendas', 'Presente', 'Outros']
  };
  const CATEGORY_COLORS = ['#00d69a', '#36c9e8', '#f4bd62', '#ff737d', '#7b9cff', '#b58cff', '#52c7b8', '#e89b68', '#8ca0aa'];
  const $ = (selector) => document.querySelector(selector);
  const elements = {
    todayLabel: $('#todayLabel'), greetingText: $('#greetingText'), yearLabel: $('#yearLabel'), monthFilter: $('#monthFilter'), currentMonthBtn: $('#currentMonthBtn'),
    balanceValue: $('#balanceValue'), balanceStatus: $('#balanceStatus'), incomeValue: $('#incomeValue'), expenseValue: $('#expenseValue'),
    incomeCount: $('#incomeCount'), expenseCount: $('#expenseCount'), monthlyChart: $('#monthlyChart'), categoryDonut: $('#categoryDonut'),
    categoryTotal: $('#categoryTotal'), categoryLegend: $('#categoryLegend'), transactionList: $('#transactionList'), emptyState: $('#emptyState'),
    resultsCount: $('#resultsCount'), searchInput: $('#searchInput'), typeFilter: $('#typeFilter'), categoryFilter: $('#categoryFilter'),
    exportBtn: $('#exportBtn'), clearFiltersBtn: $('#clearFiltersBtn'), addTransactionBtn: $('#addTransactionBtn'), emptyAddBtn: $('#emptyAddBtn'),
    modalBackdrop: $('#modalBackdrop'), modalTitle: $('#modalTitle'), closeModalBtn: $('#closeModalBtn'), cancelModalBtn: $('#cancelModalBtn'),
    transactionForm: $('#transactionForm'), transactionId: $('#transactionId'), description: $('#description'), amount: $('#amount'),
    category: $('#category'), date: $('#date'), saveTransactionBtn: $('#saveTransactionBtn'), toast: $('#toast')
  };

  let transactions = loadTransactions();
  let activeType = 'expense';
  let toastTimeout;
  let lastFocusedElement = null;

  function localDateString(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  function currentMonthString(date = new Date()) { return localDateString(date).slice(0, 7); }
  function parseLocalDate(value) {
    const [year, month, day] = value.split('-').map(Number);
    return new Date(year, month - 1, day, 12);
  }
  function formatCurrency(value, compact = false) {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: compact ? 'compact' : 'standard', maximumFractionDigits: compact ? 1 : 2 }).format(value);
  }
  function formatDate(value) {
    return new Intl.DateTimeFormat('pt-BR').format(parseLocalDate(value));
  }
  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  }
  function loadTransactions() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (!Array.isArray(saved)) return [];
      return saved.filter((item) => item && typeof item.id === 'string' && typeof item.description === 'string' && Number.isFinite(Number(item.amount)) && Number(item.amount) > 0 && ['income', 'expense'].includes(item.type) && typeof item.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.date) && typeof item.category === 'string')
        .map((item) => ({ ...item, amount: Number(item.amount) }));
    } catch (error) {
      console.warn('Não foi possível ler os dados salvos:', error);
      return [];
    }
  }
  function saveTransactions() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
      return true;
    } catch (error) {
      console.error('Não foi possível salvar as transações:', error);
      showToast('Não foi possível salvar. Verifique o espaço disponível no navegador.');
      return false;
    }
  }
  function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add('show');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => elements.toast.classList.remove('show'), 2800);
  }
  function getSelectedTransactions() {
    const month = elements.monthFilter.value;
    return transactions.filter((item) => !month || item.date.startsWith(month));
  }
  function getVisibleTransactions() {
    const query = elements.searchInput.value.trim().toLocaleLowerCase('pt-BR');
    return getSelectedTransactions().filter((item) => {
      const matchesType = elements.typeFilter.value === 'all' || item.type === elements.typeFilter.value;
      const matchesCategory = elements.categoryFilter.value === 'all' || item.category === elements.categoryFilter.value;
      const matchesSearch = !query || `${item.description} ${item.category}`.toLocaleLowerCase('pt-BR').includes(query);
      return matchesType && matchesCategory && matchesSearch;
    }).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }
  function updateCategoryOptions() {
    const typeCategories = activeType === 'income' ? CATEGORIES.income : CATEGORIES.expense;
    elements.category.innerHTML = typeCategories.map((category) => `<option value="${escapeHTML(category)}">${escapeHTML(category)}</option>`).join('');
  }
  function updateFilterCategories() {
    const selected = elements.categoryFilter.value;
    const categories = [...new Set(getSelectedTransactions().map((item) => item.category))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    elements.categoryFilter.innerHTML = '<option value="all">Todas as categorias</option>' + categories.map((category) => `<option value="${escapeHTML(category)}">${escapeHTML(category)}</option>`).join('');
    if (categories.includes(selected)) elements.categoryFilter.value = selected;
  }
  function renderSummary() {
    const selected = getSelectedTransactions();
    const incomeItems = selected.filter((item) => item.type === 'income');
    const expenseItems = selected.filter((item) => item.type === 'expense');
    const income = incomeItems.reduce((sum, item) => sum + item.amount, 0);
    const expense = expenseItems.reduce((sum, item) => sum + item.amount, 0);
    const balance = income - expense;
    elements.balanceValue.textContent = formatCurrency(balance);
    elements.balanceValue.style.fontSize = Math.abs(balance) >= 1000000 ? '20px' : '';
    elements.balanceStatus.textContent = selected.length === 0 ? 'Comece por aqui' : balance > 0 ? 'Saldo positivo' : balance < 0 ? 'Saldo negativo' : 'Saldo equilibrado';
    elements.balanceStatus.className = `status-pill ${selected.length === 0 ? 'neutral' : balance > 0 ? 'positive' : balance < 0 ? 'negative' : 'neutral'}`;
    elements.incomeValue.textContent = formatCurrency(income);
    elements.expenseValue.textContent = formatCurrency(expense);
    elements.incomeCount.textContent = `${incomeItems.length} ${incomeItems.length === 1 ? 'entrada' : 'entradas'}`;
    elements.expenseCount.textContent = `${expenseItems.length} ${expenseItems.length === 1 ? 'saída' : 'saídas'}`;
  }
  function renderMonthlyChart() {
    const selectedMonth = elements.monthFilter.value || currentMonthString();
    const [year, month] = selectedMonth.split('-').map(Number);
    const months = Array.from({ length: 6 }, (_, index) => new Date(year, month - 6 + index, 1));
    const values = months.map((date) => {
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const monthItems = transactions.filter((item) => item.date.startsWith(key));
      return {
        label: new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(date).replace('.', ''),
        income: monthItems.filter((item) => item.type === 'income').reduce((sum, item) => sum + item.amount, 0),
        expense: monthItems.filter((item) => item.type === 'expense').reduce((sum, item) => sum + item.amount, 0)
      };
    });
    const maxValue = Math.max(1, ...values.flatMap((item) => [item.income, item.expense]));
    const yLabels = [maxValue, maxValue / 2, 0].map((value) => `<span>${formatCurrency(value, true)}</span>`).join('');
    const bars = values.map((item) => {
      const incomeHeight = item.income ? Math.max(3, item.income / maxValue * 100) : 2;
      const expenseHeight = item.expense ? Math.max(3, item.expense / maxValue * 100) : 2;
      return `<div class="chart-month"><div class="bar-pair"><div class="bar income" style="height:${incomeHeight}%" title="Receitas: ${formatCurrency(item.income)}"></div><div class="bar expense" style="height:${expenseHeight}%" title="Despesas: ${formatCurrency(item.expense)}"></div></div><small>${escapeHTML(item.label)}</small></div>`;
    }).join('');
    elements.monthlyChart.innerHTML = `<div class="chart-y-labels">${yLabels}</div><div class="chart-plot">${bars}</div>`;
  }
  function renderCategoryChart() {
    const expenses = getSelectedTransactions().filter((item) => item.type === 'expense');
    const totals = new Map();
    expenses.forEach((item) => totals.set(item.category, (totals.get(item.category) || 0) + item.amount));
    const sorted = [...totals.entries()].sort((a, b) => b[1] - a[1]);
    const total = sorted.reduce((sum, [, amount]) => sum + amount, 0);
    elements.categoryTotal.textContent = formatCurrency(total, true);
    if (!total) {
      elements.categoryDonut.style.background = 'conic-gradient(#26353c 0deg 360deg)';
      elements.categoryLegend.innerHTML = '<p class="empty-chart-copy">Suas categorias aparecerão aqui.</p>';
      return;
    }
    let currentDegree = 0;
    const segments = sorted.map(([, amount], index) => {
      const nextDegree = currentDegree + amount / total * 360;
      const segment = `${CATEGORY_COLORS[index % CATEGORY_COLORS.length]} ${currentDegree}deg ${nextDegree}deg`;
      currentDegree = nextDegree;
      return segment;
    });
    elements.categoryDonut.style.background = `conic-gradient(${segments.join(',')})`;
    elements.categoryLegend.innerHTML = sorted.slice(0, 6).map(([category, amount], index) => `<div class="legend-item"><i class="legend-swatch" style="background:${CATEGORY_COLORS[index % CATEGORY_COLORS.length]}"></i><span>${escapeHTML(category)}</span><strong class="legend-amount">${Math.round(amount / total * 100)}%</strong></div>`).join('');
  }
  function renderTransactions() {
    const visible = getVisibleTransactions();
    elements.transactionList.innerHTML = visible.map((item) => {
      const isIncome = item.type === 'income';
      return `<tr><td><div class="transaction-name"><span class="transaction-symbol ${item.type}">${isIncome ? '↙' : '↗'}</span><span>${escapeHTML(item.description)}</span></div></td><td><span class="category-tag">${escapeHTML(item.category)}</span></td><td>${formatDate(item.date)}</td><td><span class="type-tag ${item.type}">${isIncome ? 'Receita' : 'Despesa'}</span></td><td class="align-right amount-cell ${item.type}">${isIncome ? '+' : '−'} ${formatCurrency(item.amount)}</td><td class="actions-cell"><button class="row-action" data-action="edit" data-id="${escapeHTML(item.id)}" aria-label="Editar ${escapeHTML(item.description)}" title="Editar">✎</button><button class="row-action" data-action="delete" data-id="${escapeHTML(item.id)}" aria-label="Excluir ${escapeHTML(item.description)}" title="Excluir">×</button></td></tr>`;
    }).join('');
    const isEmpty = visible.length === 0;
    elements.emptyState.classList.toggle('visible', isEmpty);
    elements.transactionList.parentElement.querySelector('table').style.display = isEmpty ? 'none' : 'table';
    elements.resultsCount.textContent = `Mostrando ${visible.length} ${visible.length === 1 ? 'transação' : 'transações'}`;
    elements.exportBtn.disabled = visible.length === 0;
  }
  function renderAll() {
    updateFilterCategories();
    renderSummary();
    renderMonthlyChart();
    renderCategoryChart();
    renderTransactions();
  }
  function clearValidation() {
    ['description', 'amount', 'category', 'date'].forEach((field) => {
      $(`#${field}`).classList.remove('invalid');
      $(`#${field}Error`).textContent = '';
    });
  }
  function validateForm() {
    clearValidation();
    let valid = true;
    const description = elements.description.value.trim();
    const amount = Number(elements.amount.value);
    const date = elements.date.value;
    const checks = [
      ['description', !description, 'Informe uma descrição.'],
      ['amount', !Number.isFinite(amount) || amount <= 0 || amount > 999999999, 'Informe um valor maior que zero.'],
      ['date', !date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parseLocalDate(date).getTime()), 'Informe uma data válida.'],
      ['category', !elements.category.value, 'Selecione uma categoria.']
    ];
    checks.forEach(([field, hasError, message]) => {
      if (hasError) {
        valid = false;
        $(`#${field}`).classList.add('invalid');
        $(`#${field}Error`).textContent = message;
      }
    });
    return valid;
  }
  function openModal(transaction = null) {
    lastFocusedElement = document.activeElement;
    elements.transactionForm.reset();
    clearValidation();
    activeType = transaction ? transaction.type : 'expense';
    document.querySelectorAll('.type-option').forEach((button) => {
      const selected = button.dataset.type === activeType;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    updateCategoryOptions();
    elements.transactionId.value = transaction ? transaction.id : '';
    elements.description.value = transaction ? transaction.description : '';
    elements.amount.value = transaction ? transaction.amount : '';
    elements.category.value = transaction ? transaction.category : CATEGORIES[activeType][0];
    elements.date.value = transaction ? transaction.date : localDateString();
    elements.modalTitle.textContent = transaction ? 'Editar transação' : 'Nova transação';
    elements.saveTransactionBtn.textContent = transaction ? 'Salvar alterações' : 'Salvar transação';
    elements.modalBackdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    elements.description.focus();
  }
  function closeModal() {
    elements.modalBackdrop.hidden = true;
    document.body.style.overflow = '';
    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') lastFocusedElement.focus();
  }
  function handleSubmit(event) {
    event.preventDefault();
    if (!validateForm()) return;
    const id = elements.transactionId.value;
    const existing = id ? transactions.find((item) => item.id === id) : null;
    const record = {
      id: id || (window.crypto && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`),
      description: elements.description.value.trim(), amount: Number(elements.amount.value), category: elements.category.value,
      date: elements.date.value, type: activeType
    };
    const previous = transactions;
    transactions = existing ? transactions.map((item) => item.id === id ? record : item) : [record, ...transactions];
    if (!saveTransactions()) { transactions = previous; return; }
    elements.monthFilter.value = record.date.slice(0, 7);
    elements.searchInput.value = '';
    elements.typeFilter.value = 'all';
    elements.categoryFilter.value = 'all';
    closeModal();
    renderAll();
    showToast(existing ? 'Transação atualizada com sucesso!' : 'Transação adicionada com sucesso!');
  }
  function handleListAction(event) {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const item = transactions.find((transaction) => transaction.id === button.dataset.id);
    if (!item) return;
    if (button.dataset.action === 'edit') openModal(item);
    if (button.dataset.action === 'delete') {
      if (!window.confirm(`Deseja realmente excluir a transação "${item.description}"?`)) return;
      const previous = transactions;
      transactions = transactions.filter((transaction) => transaction.id !== item.id);
      if (!saveTransactions()) { transactions = previous; return; }
      renderAll();
      showToast('Transação excluída.');
    }
  }
  function exportCSV() {
    const visible = getVisibleTransactions();
    if (!visible.length) return;
    const safeText = (value) => /^[\s]*[=+\-@]/.test(String(value)) ? `'${value}` : value;
    const rows = [['Descrição', 'Tipo', 'Categoria', 'Data', 'Valor'], ...visible.map((item) => [safeText(item.description), item.type === 'income' ? 'Receita' : 'Despesa', safeText(item.category), item.date, item.amount.toFixed(2).replace('.', ',')])];
    const csv = '\uFEFF' + rows.map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `finansync-transacoes-${elements.monthFilter.value || 'todos'}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Arquivo CSV exportado!');
  }
  function init() {
    const now = new Date();
    elements.todayLabel.textContent = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(now);
    const hour = now.getHours();
    elements.greetingText.textContent = hour < 12 ? 'Bom dia!' : hour < 18 ? 'Boa tarde!' : 'Boa noite!';
    elements.yearLabel.textContent = now.getFullYear();
    elements.monthFilter.value = currentMonthString(now);
    elements.addTransactionBtn.addEventListener('click', () => openModal());
    elements.emptyAddBtn.addEventListener('click', () => openModal());
    elements.closeModalBtn.addEventListener('click', closeModal);
    elements.cancelModalBtn.addEventListener('click', closeModal);
    elements.modalBackdrop.addEventListener('click', (event) => { if (event.target === elements.modalBackdrop) closeModal(); });
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !elements.modalBackdrop.hidden) closeModal(); });
    elements.transactionForm.addEventListener('submit', handleSubmit);
    document.querySelectorAll('.type-option').forEach((button) => button.addEventListener('click', () => {
      activeType = button.dataset.type;
      document.querySelectorAll('.type-option').forEach((option) => {
        const selected = option === button;
        option.classList.toggle('selected', selected);
        option.setAttribute('aria-pressed', String(selected));
      });
      updateCategoryOptions();
    }));
    elements.transactionList.addEventListener('click', handleListAction);
    elements.monthFilter.addEventListener('change', renderAll);
    elements.currentMonthBtn.addEventListener('click', () => { elements.monthFilter.value = currentMonthString(); renderAll(); });
    [elements.searchInput, elements.typeFilter, elements.categoryFilter].forEach((element) => element.addEventListener(element === elements.searchInput ? 'input' : 'change', renderTransactions));
    elements.clearFiltersBtn.addEventListener('click', () => {
      elements.searchInput.value = '';
      elements.typeFilter.value = 'all';
      elements.categoryFilter.value = 'all';
      renderTransactions();
    });
    elements.exportBtn.addEventListener('click', exportCSV);
    renderAll();
  }
  init();
})();
