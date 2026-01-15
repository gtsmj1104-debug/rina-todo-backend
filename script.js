// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.8.0/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/12.8.0/firebase-analytics.js";
import { getDatabase, ref, push, set, update, remove, onValue, off, query as rtdbQuery, orderByChild, get } from "https://www.gstatic.com/firebasejs/12.8.0/firebase-database.js";

// Your web app's Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyBHp8XFnGw9jG9RxcN-3XkvkWFSvjOYjFM",
    authDomain: "rina-todo-backend.firebaseapp.com",
    projectId: "rina-todo-backend",
    storageBucket: "rina-todo-backend.firebasestorage.app",
    messagingSenderId: "61645652574",
    appId: "1:61645652574:web:aa3e21602279589ae0eacf",
    databaseURL: "https://rina-todo-backend-default-rtdb.firebaseio.com"
};

// Initialize Firebase
let app;
let db;
let analytics;

try {
    app = initializeApp(firebaseConfig);
    analytics = getAnalytics(app);
    db = getDatabase(app);  // Realtime Database 사용
    
    console.log('✅ Firebase 초기화 성공');
    console.log('Firebase App:', app);
    console.log('Realtime Database:', db);
    console.log('Database URL:', firebaseConfig.databaseURL);
} catch (error) {
    console.error('❌ Firebase 초기화 실패:', error);
    alert(`Firebase 초기화에 실패했습니다: ${error.message}`);
}

// 할일 데이터 저장소
let todos = [];
let currentFilter = 'all';

// DOM 요소
const todoInput = document.getElementById('todoInput');
const addBtn = document.getElementById('addBtn');
const todoList = document.getElementById('todoList');
const todoCount = document.getElementById('todoCount');
const filterBtns = document.querySelectorAll('.filter-btn');

// Realtime Database에서 할일 목록 가져오기 (실시간 업데이트)
function loadTodos() {
    if (!db) {
        console.error('Database가 초기화되지 않았습니다.');
        return;
    }
    
    try {
        const todosRef = ref(db, 'todos');
        
        // 실시간 업데이트 리스너 설정
        // 데이터가 변경될 때마다 자동으로 호출됨
        onValue(todosRef, (snapshot) => {
            todos = [];
            
            const data = snapshot.val();
            
            if (data) {
                // 객체를 배열로 변환
                Object.keys(data).forEach((key) => {
                    todos.push({
                        id: key,  // Realtime Database 키
                        text: data[key].text,
                        completed: data[key].completed || false,
                        createdAt: data[key].createdAt
                    });
                });
                
                // createdAt 기준 내림차순 정렬 (최신순)
                todos.sort((a, b) => {
                    const dateA = new Date(a.createdAt || 0);
                    const dateB = new Date(b.createdAt || 0);
                    return dateB - dateA;
                });
            }
            
            console.log(`✅ Realtime Database에서 할일 ${todos.length}개를 가져왔습니다.`);
            renderTodos();
            
        }, (error) => {
            console.error('❌ 할일 불러오기 실패:', error);
            alert(`할일을 불러오는 중 오류가 발생했습니다: ${error.message}`);
            
            // 에러 발생 시 빈 목록 표시
            todos = [];
            renderTodos();
        });
        
    } catch (error) {
        console.error('Firebase 연결 오류:', error);
        alert('Firebase 연결에 실패했습니다. 페이지를 새로고침해주세요.');
    }
}

// Realtime Database에서 할일 목록 한 번만 가져오기 (실시간 업데이트 없음)
async function fetchTodosOnce() {
    if (!db) {
        console.error('Database가 초기화되지 않았습니다.');
        return;
    }
    
    try {
        const todosRef = ref(db, 'todos');
        const snapshot = await get(todosRef);
        
        todos = [];
        
        const data = snapshot.val();
        
        if (data) {
            Object.keys(data).forEach((key) => {
                todos.push({
                    id: key,
                    text: data[key].text,
                    completed: data[key].completed || false,
                    createdAt: data[key].createdAt
                });
            });
            
            // createdAt 기준 내림차순 정렬
            todos.sort((a, b) => {
                const dateA = new Date(a.createdAt || 0);
                const dateB = new Date(b.createdAt || 0);
                return dateB - dateA;
            });
        }
        
        console.log(`✅ Realtime Database에서 할일 ${todos.length}개를 한 번 가져왔습니다.`);
        renderTodos();
        
    } catch (error) {
        console.error('할일 불러오기 실패:', error);
        alert(`할일을 불러오는 중 오류가 발생했습니다: ${error.message}`);
    }
}

// Firebase Realtime Database를 통해 할일 추가
async function addTodo() {
    // Firebase 초기화 확인
    if (!db) {
        console.error('❌ Realtime Database가 초기화되지 않았습니다.');
        alert('Firebase가 초기화되지 않았습니다. 페이지를 새로고침해주세요.');
        return;
    }
    
    // 입력값 가져오기 및 검증
    const text = todoInput.value.trim();
    
    if (text === '') {
        alert('할일을 입력해주세요!');
        todoInput.focus();
        return;
    }
    
    // 최대 길이 제한 (선택사항)
    if (text.length > 200) {
        alert('할일은 200자 이하로 입력해주세요.');
        return;
    }
    
    // 버튼 비활성화 (중복 추가 방지)
    addBtn.disabled = true;
    addBtn.textContent = '추가 중...';
    
    try {
        console.log('📝 할일 추가 시작...');
        console.log('입력된 텍스트:', text);
        console.log('Realtime Database:', db);
        
        // Firebase Realtime Database에 저장할 할일 객체 생성
        const newTodo = {
            text: text,
            completed: false,
            createdAt: new Date().toISOString()  // 생성 시간 저장
        };
        
        console.log('저장할 할일 객체:', newTodo);
        
        // Firebase Realtime Database의 'todos' 경로에 새 데이터 추가
        console.log('Realtime Database에 데이터 추가 시도...');
        const todosRef = ref(db, 'todos');
        const newTodoRef = push(todosRef);  // 자동으로 고유 키 생성
        
        console.log('새 할일 참조:', newTodoRef);
        console.log('새 할일 키:', newTodoRef.key);
        
        await set(newTodoRef, newTodo);
        
        // 성공 로그
        console.log('✅ 할일이 Realtime Database에 성공적으로 추가되었습니다.');
        console.log('할일 키:', newTodoRef.key);
        console.log('할일 경로:', newTodoRef.toString());
        console.log('할일 내용:', text);
        
        // 입력 필드 초기화 및 포커스
        todoInput.value = '';
        todoInput.focus();
        
        // 참고: onValue 리스너가 자동으로 화면을 업데이트함
        // 따라서 별도로 renderTodos()를 호출할 필요 없음
        
    } catch (error) {
        // 에러 처리
        console.error('❌ 할일 추가 실패:', error);
        console.error('에러 전체 객체:', error);
        console.error('에러 코드:', error.code);
        console.error('에러 메시지:', error.message);
        console.error('에러 스택:', error.stack);
        
        // 사용자에게 친화적인 에러 메시지 표시
        let errorMessage = '할일 추가 중 오류가 발생했습니다.';
        
        if (error.code === 'PERMISSION_DENIED' || error.code === 'permission-denied') {
            errorMessage = 'Firebase 권한이 없습니다.\n\nRealtime Database 보안 규칙을 확인해주세요:\n1. Firebase 콘솔 접속\n2. Realtime Database > Rules\n3. 다음 규칙 추가:\n\n{\n  "rules": {\n    "todos": {\n      ".read": true,\n      ".write": true\n    }\n  }\n}';
        } else if (error.code === 'UNAVAILABLE' || error.code === 'unavailable') {
            errorMessage = 'Firebase 서비스에 연결할 수 없습니다.\n인터넷 연결을 확인해주세요.';
        } else {
            errorMessage = `할일 추가 중 오류가 발생했습니다.\n\n에러 코드: ${error.code}\n에러 메시지: ${error.message}\n\n브라우저 콘솔을 확인해주세요.`;
        }
        
        alert(errorMessage);
        
        // 에러 발생 시 입력값 유지 (사용자가 다시 시도할 수 있도록)
        
    } finally {
        // 항상 버튼 다시 활성화
        addBtn.disabled = false;
        addBtn.textContent = '추가';
    }
}

// Firebase Realtime Database를 통해 할일 삭제
async function deleteTodo(id) {
    if (!db) {
        console.error('Database가 초기화되지 않았습니다.');
        return;
    }
    
    // 삭제할 할일 찾기
    const todo = todos.find(t => t.id === id);
    if (!todo) {
        console.error('삭제할 할일을 찾을 수 없습니다.');
        return;
    }
    
    // 사용자 확인
    if (!confirm(`"${todo.text}" 할일을 정말 삭제하시겠습니까?`)) {
        return;
    }
    
    try {
        // Firebase Realtime Database에서 데이터 삭제
        const todoRef = ref(db, `todos/${id}`);
        await remove(todoRef);
        
        // 성공 로그
        console.log('✅ 할일이 Realtime Database에서 성공적으로 삭제되었습니다.');
        console.log('삭제된 할일 키:', id);
        console.log('삭제된 할일 내용:', todo.text);
        
        // 참고: onValue 리스너가 자동으로 화면을 업데이트함
        // 따라서 별도로 renderTodos()를 호출할 필요 없음
        
    } catch (error) {
        // 에러 처리
        console.error('❌ 할일 삭제 실패:', error);
        console.error('에러 코드:', error.code);
        console.error('에러 메시지:', error.message);
        
        // 사용자에게 친화적인 에러 메시지 표시
        let errorMessage = '할일 삭제 중 오류가 발생했습니다.';
        
        if (error.code === 'PERMISSION_DENIED' || error.code === 'permission-denied') {
            errorMessage = 'Firebase 권한이 없습니다. Realtime Database 보안 규칙을 확인해주세요.';
        } else if (error.code === 'UNAVAILABLE' || error.code === 'unavailable') {
            errorMessage = 'Firebase 서비스에 연결할 수 없습니다. 인터넷 연결을 확인해주세요.';
        } else {
            errorMessage = `할일 삭제 중 오류가 발생했습니다: ${error.message}`;
        }
        
        alert(errorMessage);
    }
}

// Firebase Realtime Database를 통해 할일 완료 상태 토글
async function toggleTodo(id) {
    if (!db) {
        console.error('Database가 초기화되지 않았습니다.');
        return;
    }
    
    const todo = todos.find(t => t.id === id);
    if (!todo) {
        console.error('상태를 변경할 할일을 찾을 수 없습니다.');
        return;
    }
    
    const newCompletedState = !todo.completed;
    
    try {
        // Firebase Realtime Database에서 완료 상태 업데이트
        const todoRef = ref(db, `todos/${id}`);
        await update(todoRef, {
            completed: newCompletedState,
            updatedAt: new Date().toISOString()  // 수정 시간 추가
        });
        
        // 성공 로그
        console.log(`✅ 할일 상태가 Realtime Database에서 성공적으로 변경되었습니다.`);
        console.log('할일 키:', id);
        console.log('할일 내용:', todo.text);
        console.log('새로운 상태:', newCompletedState ? '완료' : '진행중');
        
        // 참고: onValue 리스너가 자동으로 화면을 업데이트함
        
    } catch (error) {
        // 에러 처리
        console.error('❌ 할일 상태 변경 실패:', error);
        console.error('에러 코드:', error.code);
        console.error('에러 메시지:', error.message);
        
        // 사용자에게 친화적인 에러 메시지 표시
        let errorMessage = '할일 상태 변경 중 오류가 발생했습니다.';
        
        if (error.code === 'PERMISSION_DENIED' || error.code === 'permission-denied') {
            errorMessage = 'Firebase 권한이 없습니다. Realtime Database 보안 규칙을 확인해주세요.';
        } else if (error.code === 'UNAVAILABLE' || error.code === 'unavailable') {
            errorMessage = 'Firebase 서비스에 연결할 수 없습니다. 인터넷 연결을 확인해주세요.';
        } else {
            errorMessage = `할일 상태 변경 중 오류가 발생했습니다: ${error.message}`;
        }
        
        alert(errorMessage);
        
        // 에러 발생 시 체크박스 상태 복원
        const todoItem = document.querySelector(`[data-id="${id}"]`);
        if (todoItem) {
            const checkbox = todoItem.querySelector('.todo-checkbox');
            if (checkbox) {
                checkbox.checked = todo.completed;
            }
        }
    }
}

// Firebase Realtime Database를 통해 할일 수정 모드 진입
function editTodo(id) {
    console.log('📝 수정 모드 진입 시도, 할일 ID:', id);
    
    // 수정할 할일 찾기
    const todo = todos.find(t => t.id === id);
    if (!todo) {
        console.error('❌ 수정할 할일을 찾을 수 없습니다. ID:', id);
        console.log('현재 할일 목록:', todos);
        alert('수정할 할일을 찾을 수 없습니다.');
        return;
    }
    
    console.log('✅ 수정할 할일 찾음:', todo);
    
    // DOM 요소 가져오기
    const todoItem = document.querySelector(`[data-id="${id}"]`);
    if (!todoItem) {
        console.error('❌ 할일 DOM 요소를 찾을 수 없습니다. ID:', id);
        // DOM이 아직 렌더링되지 않았을 수 있으므로 잠시 후 다시 시도
        setTimeout(() => {
            const retryItem = document.querySelector(`[data-id="${id}"]`);
            if (retryItem) {
                editTodo(id);
            } else {
                alert('할일 요소를 찾을 수 없습니다. 페이지를 새로고침해주세요.');
            }
        }, 100);
        return;
    }
    
    const todoText = todoItem.querySelector('.todo-text');
    if (!todoText) {
        console.error('❌ 할일 텍스트 요소를 찾을 수 없습니다.');
        return;
    }
    
    const originalText = todo.text;
    console.log('원본 텍스트:', originalText);
    
    // 편집 모드로 전환
    todoText.contentEditable = true;
    todoText.classList.add('editing');
    
    // 체크된 할일의 경우 completed 클래스가 있어도 편집 가능하도록
    todoItem.classList.remove('completed'); // 편집 중에는 completed 스타일 제거
    
    todoText.focus();
    
    // 텍스트 선택
    try {
        const range = document.createRange();
        range.selectNodeContents(todoText);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
    } catch (e) {
        console.warn('텍스트 선택 실패:', e);
    }
    
    // 저장/취소 버튼 생성
    const actions = todoItem.querySelector('.todo-actions');
    const saveBtn = document.createElement('button');
    saveBtn.className = 'btn-save';
    saveBtn.textContent = '저장';
    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'btn-cancel';
    cancelBtn.textContent = '취소';
    
    // 기존 버튼 숨기기
    const editBtn = actions.querySelector('.btn-edit');
    const deleteBtn = actions.querySelector('.btn-delete');
    editBtn.style.display = 'none';
    deleteBtn.style.display = 'none';
    
    actions.appendChild(saveBtn);
    actions.appendChild(cancelBtn);
    
    // 저장 버튼 클릭 - Firebase Realtime Database에 수정사항 저장
    saveBtn.addEventListener('click', async () => {
        if (!db) {
            console.error('Database가 초기화되지 않았습니다.');
            return;
        }
        
        const newText = todoText.textContent.trim();
        
        // 입력 검증
        if (newText === '') {
            alert('할일 내용을 입력해주세요!');
            todoText.focus();
            return;
        }
        
        // 최대 길이 제한
        if (newText.length > 200) {
            alert('할일은 200자 이하로 입력해주세요.');
            return;
        }
        
        // 원본과 동일한지 확인
        if (newText === originalText) {
            // 변경사항이 없으면 편집 모드 종료
            todoText.contentEditable = false;
            todoText.classList.remove('editing');
            renderTodos();
            return;
        }
        
        // 저장 버튼 비활성화
        saveBtn.disabled = true;
        saveBtn.textContent = '저장 중...';
        
        try {
            // Firebase Realtime Database에서 데이터 업데이트
            const todoRef = ref(db, `todos/${id}`);
            await update(todoRef, {
                text: newText,
                updatedAt: new Date().toISOString()  // 수정 시간 추가
            });
            
            // 성공 로그
            console.log('✅ 할일이 Realtime Database에서 성공적으로 수정되었습니다.');
            console.log('수정된 할일 키:', id);
            console.log('원본 내용:', originalText);
            console.log('수정된 내용:', newText);
            
            // 편집 모드 종료 - 일반 목록 보기 모드로 전환
            // 1. 편집 가능 상태 비활성화
            todoText.contentEditable = false;
            todoText.classList.remove('editing');
            
            // 2. 저장/취소 버튼 제거 (명시적으로)
            if (saveBtn && saveBtn.parentNode) {
                saveBtn.parentNode.removeChild(saveBtn);
            }
            if (cancelBtn && cancelBtn.parentNode) {
                cancelBtn.parentNode.removeChild(cancelBtn);
            }
            
            // 3. 화면을 즉시 다시 렌더링하여 편집 모드 UI를 완전히 제거하고
            //    일반 목록 보기 모드(수정/삭제 버튼)로 전환
            //    onValue 리스너가 데이터는 자동으로 업데이트하지만,
            //    편집 모드 UI를 정리하기 위해 명시적으로 호출
            renderTodos();
            
            // 4. 저장 완료 후 사용자에게 피드백
            console.log('✅ 할일 수정 완료 - 일반 목록 보기 모드로 전환됨');
            
        } catch (error) {
            // 에러 처리
            console.error('❌ 할일 수정 실패:', error);
            console.error('에러 코드:', error.code);
            console.error('에러 메시지:', error.message);
            
            // 사용자에게 친화적인 에러 메시지 표시
            let errorMessage = '할일 수정 중 오류가 발생했습니다.';
            
            if (error.code === 'PERMISSION_DENIED' || error.code === 'permission-denied') {
                errorMessage = 'Firebase 권한이 없습니다. Realtime Database 보안 규칙을 확인해주세요.';
            } else if (error.code === 'UNAVAILABLE' || error.code === 'unavailable') {
                errorMessage = 'Firebase 서비스에 연결할 수 없습니다. 인터넷 연결을 확인해주세요.';
            } else {
                errorMessage = `할일 수정 중 오류가 발생했습니다: ${error.message}`;
            }
            
            alert(errorMessage);
            
            // 에러 발생 시 원본 텍스트로 복원
            todoText.textContent = originalText;
            renderTodos();
        } finally {
            // 버튼 다시 활성화
            saveBtn.disabled = false;
            saveBtn.textContent = '저장';
        }
    });
    
    // 취소 버튼 클릭 - 수정 취소
    cancelBtn.addEventListener('click', () => {
        console.log('할일 수정 취소');
        
        // 원본 텍스트로 복원
        todoText.textContent = originalText;
        todoText.contentEditable = false;
        todoText.classList.remove('editing');
        
        // 저장/취소 버튼 제거
        if (saveBtn && saveBtn.parentNode) {
            saveBtn.parentNode.removeChild(saveBtn);
        }
        if (cancelBtn && cancelBtn.parentNode) {
            cancelBtn.parentNode.removeChild(cancelBtn);
        }
        
        // 화면 다시 렌더링 (편집 모드 종료)
        renderTodos();
    });
    
    // Enter 키로 저장, Escape 키로 취소
    todoText.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            saveBtn.click();
        } else if (e.key === 'Escape') {
            cancelBtn.click();
        }
    });
}

// 필터 변경
function setFilter(filter) {
    currentFilter = filter;
    filterBtns.forEach(btn => {
        if (btn.dataset.filter === filter) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
    renderTodos();
}

// 필터링된 할일 목록 가져오기
function getFilteredTodos() {
    switch (currentFilter) {
        case 'active':
            return todos.filter(todo => !todo.completed);
        case 'completed':
            return todos.filter(todo => todo.completed);
        default:
            return todos;
    }
}

// 할일 목록 렌더링
function renderTodos() {
    const filteredTodos = getFilteredTodos();
    
    if (filteredTodos.length === 0) {
        todoList.innerHTML = '<li class="empty-state">할일이 없습니다</li>';
    } else {
        todoList.innerHTML = filteredTodos.map(todo => `
            <li class="todo-item ${todo.completed ? 'completed' : ''}" data-id="${todo.id}">
                <input 
                    type="checkbox" 
                    class="todo-checkbox" 
                    ${todo.completed ? 'checked' : ''}
                    onchange="toggleTodo('${todo.id}')"
                >
                <span class="todo-text">${escapeHtml(todo.text)}</span>
                <div class="todo-actions">
                    <button class="btn-edit" onclick="editTodo('${todo.id}')">수정</button>
                    <button class="btn-delete" onclick="deleteTodo('${todo.id}')">삭제</button>
                </div>
            </li>
        `).join('');
    }
    
    // 통계 업데이트
    const totalCount = todos.length;
    const activeCount = todos.filter(t => !t.completed).length;
    const completedCount = todos.filter(t => t.completed).length;
    
    todoCount.textContent = `총 ${totalCount}개 (진행중: ${activeCount}개, 완료: ${completedCount}개)`;
}

// HTML 이스케이프 (XSS 방지)
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// 이벤트 리스너
addBtn.addEventListener('click', addTodo);

todoInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        addTodo();
    }
});

filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        setFilter(btn.dataset.filter);
    });
});

// 전역 함수로 등록 (onclick에서 접근 가능하도록)
window.editTodo = editTodo;
window.deleteTodo = deleteTodo;
window.toggleTodo = toggleTodo;

// 초기화
loadTodos();
